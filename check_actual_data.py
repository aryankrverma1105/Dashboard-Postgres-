import psycopg2
from config import DB_CONFIG

def check_actual_data():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    # 1. Let's check sample from sensor_data where distance != 0
    print("Checking sensor_data (distance != 0):")
    cur.execute("SELECT * FROM sensor_data WHERE distance != 0 LIMIT 3;")
    rows = cur.fetchall()
    for r in rows:
        print(r)
        
    # 2. Let's check device_history
    print("\nChecking device_history:")
    cur.execute("SELECT * FROM device_history LIMIT 3;")
    rows = cur.fetchall()
    for r in rows:
        print(r)
        
    # 3. Let's check live_dashboard
    print("\nChecking live_dashboard:")
    cur.execute("SELECT * FROM live_dashboard LIMIT 3;")
    rows = cur.fetchall()
    for r in rows:
        print(r)
        
    # 4. Let's see if there is any table having a text/character column containing a comma
    print("\nChecking for any text column containing a comma:")
    cur.execute("""
        SELECT table_name, column_name 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND data_type IN ('character varying', 'text');
    """)
    text_cols = cur.fetchall()
    for t_name, c_name in text_cols:
        if t_name in ['users', 'user_activity', 'login_history', 'active_sessions']:
            continue
        try:
            # We check if there's any row containing a comma in this column
            cur.execute(f"SELECT {c_name} FROM {t_name} WHERE {c_name} LIKE '%%,%%' LIMIT 1;")
            val = cur.fetchone()
            if val:
                print(f"Table: {t_name} | Column: {c_name} | Sample: {val[0][:100]}...")
        except Exception as e:
            conn.rollback()
            
    conn.close()

if __name__ == "__main__":
    check_actual_data()
