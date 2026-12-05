START TRANSACTION;
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r ON r.name = 'ADMIN' WHERE u.email = @admin_email;
DELETE ur FROM user_roles ur
JOIN users u ON u.id = ur.user_id JOIN roles r ON r.id = ur.role_id
WHERE u.email = @admin_email AND r.name = 'CUSTOMER';

SET @product = UUID(), @variant = UUID(), @warehouse = UUID(), @attribute = UUID(), @value = UUID();
INSERT INTO products (id, name, slug, status, created_at, updated_at)
VALUES (@product, 'Integration Shirt', @product_slug, 'PUBLISHED', NOW(), NOW());
INSERT INTO product_variants (id, product_id, sku, variant_name, base_price, weight_gram, created_at, updated_at)
VALUES (@variant, @product, 'INTEGRATION-SHIRT-M', 'M', 189000, 300, NOW(), NOW());
INSERT INTO product_attributes (id, name, code, type, created_at, updated_at)
VALUES (@attribute, 'Integration Size', 'integration-size', 'VARIANT', NOW(), NOW());
INSERT INTO product_attribute_values (id, attribute_id, value, display_value, created_at, updated_at)
VALUES (@value, @attribute, 'M', 'M', NOW(), NOW());
INSERT INTO variant_attribute_values (variant_id, attribute_value_id) VALUES (@variant, @value);
INSERT INTO warehouses (id, name, code, created_at, updated_at)
VALUES (@warehouse, 'Integration Warehouse', 'INTEGRATION', NOW(), NOW());
INSERT INTO inventories (id, variant_id, warehouse_id, on_hand, created_at, updated_at)
VALUES (UUID(), @variant, @warehouse, 10, NOW(), NOW());
INSERT INTO addresses (id, customer_id, receiver_name, phone_number, street_address, ward, district, city, is_default, created_at, updated_at)
SELECT UUID(), c.id, 'Integration Fixture', '0900000000', '1 Test Street', 'Ward 1', 'District 1',
       'Ho Chi Minh City', TRUE, NOW(), NOW()
FROM customers c JOIN users u ON c.user_id = u.id WHERE u.email = @customer_email;
COMMIT;

SELECT COUNT(*) FROM user_roles ur JOIN users u ON u.id = ur.user_id JOIN roles r ON r.id = ur.role_id
WHERE u.email = @admin_email AND r.name = 'ADMIN';
SELECT COUNT(*) FROM addresses a JOIN customers c ON c.id = a.customer_id JOIN users u ON u.id = c.user_id
WHERE u.email = @customer_email AND a.is_default;
