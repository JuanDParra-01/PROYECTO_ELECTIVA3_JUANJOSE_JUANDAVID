FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod main.go ./
RUN go mod tidy && CGO_ENABLED=0 go build -o /payment-service

FROM alpine:3.20
WORKDIR /app
RUN apk add --no-cache ca-certificates
COPY --from=build /payment-service ./
ENV PORT=3004
EXPOSE 3004
CMD ["./payment-service"]
