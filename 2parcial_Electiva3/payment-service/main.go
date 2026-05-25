package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

var pool *pgxpool.Pool

func main() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://app:appsecret@localhost:5432/payment_db"
	}
	var err error
	pool, err = pgxpool.New(context.Background(), dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	ctx := context.Background()
	_, err = pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS payments (
			id SERIAL PRIMARY KEY,
			order_id VARCHAR(64) NOT NULL,
			amount NUMERIC(12,2) NOT NULL,
			currency VARCHAR(3) NOT NULL DEFAULT 'USD',
			status VARCHAR(32) NOT NULL DEFAULT 'completed',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);
	`)
	if err != nil {
		log.Fatal(err)
	}

	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	http.HandleFunc("/payments", paymentsHandler)

	addr := ":3004"
	if p := os.Getenv("PORT"); p != "" {
		addr = ":" + p
	}
	fmt.Println("Payment service en", addr)
	log.Fatal(http.ListenAndServe(addr, nil))
}

func paymentsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		var body struct {
			OrderID  string  `json:"order_id"`
			Amount   float64 `json:"amount"`
			Currency string  `json:"currency"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "invalid json", http.StatusBadRequest)
			return
		}
		if body.OrderID == "" || body.Amount <= 0 {
			http.Error(w, "order_id y amount requeridos", http.StatusBadRequest)
			return
		}
		if body.Currency == "" {
			body.Currency = "USD"
		}
		ctx := r.Context()
		var id int
		var created time.Time
		err := pool.QueryRow(ctx, `
			INSERT INTO payments (order_id, amount, currency)
			VALUES ($1, $2, $3)
			RETURNING id, created_at
		`, body.OrderID, body.Amount, body.Currency).Scan(&id, &created)
		if err != nil {
			http.Error(w, "db error", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"id": id, "order_id": body.OrderID, "amount": body.Amount,
			"currency": body.Currency, "created_at": created.Format(time.RFC3339),
		})
		return
	case http.MethodGet:
		// list below
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	rows, err := pool.Query(context.Background(), `
		SELECT id, order_id, amount, currency, status, created_at
		FROM payments ORDER BY id
	`)
	if err != nil {
		http.Error(w, "db error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	type row struct {
		ID        int       `json:"id"`
		OrderID   string    `json:"order_id"`
		Amount    float64   `json:"amount"`
		Currency  string    `json:"currency"`
		Status    string    `json:"status"`
		CreatedAt time.Time `json:"created_at"`
	}
	var list []row
	for rows.Next() {
		var x row
		if err := rows.Scan(&x.ID, &x.OrderID, &x.Amount, &x.Currency, &x.Status, &x.CreatedAt); err != nil {
			http.Error(w, "scan error", http.StatusInternalServerError)
			return
		}
		list = append(list, x)
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(list)
}
