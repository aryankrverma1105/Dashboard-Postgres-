import psycopg2
from config import DB_CONFIG

def check_diff():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    # Select sample rows from sensor_data and sensor_health for each station and look at timestamps
    cur.execute("""
        SELECT d.station_id, d.timestamp as d_time, h.timestamp as h_time, (d.timestamp - h.timestamp) as diff
        FROM sensor_data d
        CROSS JOIN LATERAL (
            SELECT timestamp 
            FROM sensor_health h 
            WHERE h.station_id = d.station_id 
            ORDER BY ABS(EXTRACT(EPOCH FROM (d.timestamp - h.timestamp))) ASC 
            LIMIT 1
        ) h
        LIMIT 20;
    """)
    rows = cur.fetchall()
    print("Closest sensor_data vs sensor_health timestamp difference:")
    for r in rows:
        print(f"Station: {r[0]} | Data Time: {r[1]} | Health Time: {r[2]} | Diff: {r[3]}")
        
    conn.close()

if __name__ == "__main__":
    check_diff()
