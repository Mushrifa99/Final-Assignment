ALTER TABLE service_tiers ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'USD' AFTER price;
-- Run once against an existing GreenMarket database after backing it up.
ALTER TABLE orders ADD COLUMN buyer_country CHAR(2) NULL AFTER currency;
ALTER TABLE payments
  ADD COLUMN gateway_order_id VARCHAR(190) NULL AFTER provider_reference,
  ADD COLUMN provider_payment_id VARCHAR(190) NULL AFTER gateway_order_id,
  ADD UNIQUE KEY uq_provider_gateway_order (provider,gateway_order_id),
  ADD UNIQUE KEY uq_provider_payment_id (provider,provider_payment_id);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider ENUM('payhere','razorpay','stripe') NOT NULL,
  event_id VARCHAR(190) NOT NULL,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payment_webhook_event (provider,event_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seller_earnings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_item_id BIGINT UNSIGNED NOT NULL UNIQUE,
  seller_id BIGINT UNSIGNED NOT NULL,
  gross_amount DECIMAL(10,2) NOT NULL,
  commission_amount DECIMAL(10,2) NOT NULL,
  net_amount DECIMAL(10,2) NOT NULL,
  currency CHAR(3) NOT NULL,
  status ENUM('pending','available','paid','reversed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_earning_item FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  CONSTRAINT fk_earning_seller FOREIGN KEY (seller_id) REFERENCES users(id)
) ENGINE=InnoDB;
