import psycopg2
from config import DB_CONFIG

def inspect_mqtt_logs():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    cur.execute("SELECT COUNT(*) FROM mqtt_logs;")
    count = cur.fetchone()[0]
    print(f"Total rows in mqtt_logs: {count}")
    
    if count > 0:
        cur.execute("SELECT topic, payload, timestamp FROM mqtt_logs ORDER BY timestamp DESC LIMIT 5;")
        rows = cur.fetchall()
        print("\nSample MQTT Logs:")
        for r in rows:
            print(f"Topic: {r[0]} | Timestamp: {r[2]}")
            print(f"Payload: {r[1]}")
            
    conn.close()

if __name__ == "__main__":
    inspect_mqtt_logs()
