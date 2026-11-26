BEGIN TRANSACTION READ ONLY;
SELECT current_setting('server_version') AS postgres_version,
       current_setting('transaction_read_only') AS transaction_read_only,
       current_database() AS database_name,current_user AS database_role;
ROLLBACK;
