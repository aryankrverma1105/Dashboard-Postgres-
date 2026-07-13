import psycopg2
from config import DB_CONFIG

def find_data():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    # List of all tables we want to check
    tables = [
        'sensor_data', 'sensor_health', 'sensor_master', 'stations', 
        'device_history', 'device_status', 'devices', 'flood_dashboard', 'live_dashboard'
    ]
    
    for t in tables:
        print(f"\nChecking table: {t}")
        cur.execute(f"SELECT COUNT(*) FROM {t};")
        cnt = cur.fetchone()[0]
        print(f"Total rows: {cnt}")
        if cnt > 0:
            cur.execute(f"SELECT * FROM {t} LIMIT 3;")
            rows = cur.fetchall()
            for r in rows:
                print(r)
                
    conn.close()

if __name__ == "__main__":
    find_data()
