-- Replace the email below with the email of your already-registered account.
UPDATE users
SET primary_role = 'admin'
WHERE email = 'your-admin-email@example.com';

INSERT INTO user_roles (user_id, role, status)
SELECT id, 'admin', 'active'
FROM users
WHERE email = 'your-admin-email@example.com'
ON DUPLICATE KEY UPDATE status = 'active';
