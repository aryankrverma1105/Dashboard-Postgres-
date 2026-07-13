import psycopg2
from config import DB_CONFIG

def dump():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    print("Latest 10 rows in sensor_data for flood_unit_02:")
    cur.execute("SELECT record_id, timestamp, distance FROM sensor_data WHERE station_id = 'flood_unit_02' ORDER BY timestamp DESC LIMIT 10;")
    d_rows = cur.fetchall()
    for r in d_rows:
        print(f"  Record ID: {r[0]} | Time: {r[1]} | Dist: {r[2][:30]}")
        
    print("\nLatest 10 rows in sensor_health for flood_unit_02:")
    cur.execute("SELECT record_id, timestamp, battery, sensor_health FROM sensor_health WHERE station_id = 'flood_unit_02' ORDER BY timestamp DESC LIMIT 10;")
    h_rows = cur.fetchall()
    for r in h_rows:
        print(f"  Record ID: {r[0]} | Time: {r[1]} | Battery: {r[2]} | Health: {r[3]}")
        
    conn.close()

if __name__ == "__main__":
    dump()
