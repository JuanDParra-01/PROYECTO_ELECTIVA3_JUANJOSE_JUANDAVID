import os
from contextlib import asynccontextmanager

import psycopg2
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Union


def get_conn():
    return psycopg2.connect(
        os.environ.get(
            "DATABASE_URL",
            "postgres://app:appsecret@localhost:5432/order_db",
        )
    )


def init_db():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS orders (
                    id SERIAL PRIMARY KEY,
                    customer_id VARCHAR(64) NOT NULL,
                    items_json JSONB NOT NULL,
                    status VARCHAR(32) NOT NULL DEFAULT 'pending',
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                """
            )
        conn.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Order Service", lifespan=lifespan)


class OrderCreate(BaseModel):
    customer_id: str = Field(..., min_length=1)
    items: Union[list, dict]
    status: str = "pending"


@app.post("/orders")
async def create_order(body: OrderCreate):
    import json

    items_json = json.dumps(body.items)
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO orders (customer_id, items_json, status)
                    VALUES (%s, %s::jsonb, %s)
                    RETURNING id, customer_id, items_json, status, created_at
                    """,
                    (body.customer_id, items_json, body.status),
                )
                row = cur.fetchone()
            conn.commit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
    return {
        "id": row[0],
        "customer_id": row[1],
        "items": row[2],
        "status": row[3],
        "created_at": row[4].isoformat() if row[4] else None,
    }


@app.get("/orders")
async def list_orders():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, customer_id, items_json, status, created_at
                FROM orders ORDER BY id
                """
            )
            rows = cur.fetchall()
    return [
        {
            "id": r[0],
            "customer_id": r[1],
            "items": r[2],
            "status": r[3],
            "created_at": r[4].isoformat() if r[4] else None,
        }
        for r in rows
    ]
