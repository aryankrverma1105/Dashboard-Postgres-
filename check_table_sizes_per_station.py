import psycopg2
from config import DB_CONFIG

def check_sizes():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    cur.execute("SELECT station_id FROM sensor_master;")
    stations = [r[0] for r in cur.fetchall()]
    
    print(f"{'Station ID':<18} | {'Data Rows':<10} | {'Health Rows':<11} | {'Data Min Time':<19} | {'Health Min Time':<19}")
    print("-" * 90)
    
    for s in stations:
        cur.execute("SELECT COUNT(*), MIN(timestamp), MAX(timestamp) FROM sensor_data WHERE station_id = %s;", (s,))
        d_cnt, d_min, d_max = cur.fetchone()
        
        cur.execute("SELECT COUNT(*), MIN(timestamp), MAX(timestamp) FROM sensor_health WHERE station_id = %s;", (s,))
        h_cnt, h_min, h_max = cur.fetchone()
        
        d_min_str = str(d_min)[:19] if d_min else "N/A"
        h_min_str = str(h_min)[:19] if h_min else "N/A"
        
        print(f"{s:<18} | {d_cnt:<10} | {h_cnt:<11} | {d_min_str:<19} | {h_min_str:<19}")
        
    conn.close()

if __name__ == "__main__":
    check_sizes()
