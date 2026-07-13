import psycopg2
from config import DB_CONFIG

def check_units():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    print("Sample Sensor Master:")
    cur.execute("SELECT station_id, pit_depth FROM sensor_master LIMIT 5;")
    for r in cur.fetchall():
        print(f"Station: {r[0]} | Pit Depth: {r[1]}")
        
    print("\nSample Sensor Data (distance > 0):")
    cur.execute("SELECT station_id, distance, current_level, current_level_percent, timestamp FROM sensor_data WHERE distance > 0 LIMIT 10;")
    for r in cur.fetchall():
        print(f"Station: {r[0]} | Distance: {r[1]} | Current Level: {r[2]} | Percent: {r[3]} | Timestamp: {r[4]}")
        
    print("\nSample Sensor Health:")
    cur.execute("SELECT station_id, battery, signal_strength, rssi, timestamp FROM sensor_health LIMIT 5;")
    for r in cur.fetchall():
        print(f"Station: {r[0]} | Battery: {r[1]} | Signal: {r[2]} | RSSI: {r[3]} | Timestamp: {r[4]}")
        
    conn.close()

if __name__ == "__main__":
    check_units()
