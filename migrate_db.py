import psycopg2
from config import DB_CONFIG

def migrate():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    queries = [
        # 1. Add is_active column if it doesn't exist
        """
        ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
        """,
        # 2. Create user_permissions table
        """
        CREATE TABLE IF NOT EXISTS user_permissions (
            id SERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL,
            module_name VARCHAR(100) NOT NULL,
            enabled BOOLEAN DEFAULT FALSE,
            CONSTRAINT fk_users_permissions FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
            CONSTRAINT unique_user_module UNIQUE (user_id, module_name)
        );
        """,
        # 3. Create login_history table
        """
        CREATE TABLE IF NOT EXISTS login_history (
            id SERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL,
            ip_address VARCHAR(45),
            user_agent TEXT,
            login_time TIMESTAMP DEFAULT NOW(),
            CONSTRAINT fk_users_login_history FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
        """,
        # 4. Create user_activity table
        """
        CREATE TABLE IF NOT EXISTS user_activity (
            id SERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL,
            action VARCHAR(100) NOT NULL,
            details TEXT,
            timestamp TIMESTAMP DEFAULT NOW(),
            CONSTRAINT fk_users_activity FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
        """,
        # 5. Create active_sessions table
        """
        CREATE TABLE IF NOT EXISTS active_sessions (
            id SERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL,
            token TEXT NOT NULL UNIQUE,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT NOW(),
            CONSTRAINT fk_users_sessions FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
        """
    ]
    
    for q in queries:
        try:
            print("Executing query...")
            cur.execute(q)
            conn.commit()
            print("Success.")
        except Exception as e:
            print(f"Error executing query: {e}")
            conn.rollback()
            
    # Seed standard permissions for the default admin user
    try:
        print("Checking default admin permissions...")
        cur.execute("SELECT user_id FROM users WHERE username = 'admin';")
        admin_row = cur.fetchone()
        if admin_row:
            admin_id = admin_row[0]
            modules = [
                'Dashboard', 'Live Monitoring', 'Sensor Master', 'Sensor Data',
                'Sensor Health', 'Map', 'Analytics', 'Reports', 'Export', 'Settings', 'Users'
            ]
            for m in modules:
                cur.execute("""
                    INSERT INTO user_permissions (user_id, module_name, enabled)
                    VALUES (%s, %s, TRUE)
                    ON CONFLICT (user_id, module_name) DO UPDATE SET enabled = TRUE;
                """, (admin_id, m))
            conn.commit()
            print("Admin permissions seeded successfully.")
    except Exception as e:
        print(f"Error seeding admin permissions: {e}")
        conn.rollback()
        
    conn.close()
    print("Migration finished.")

if __name__ == "__main__":
    migrate()
