import psycopg2
from config import DB_CONFIG

def alter_column():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    try:
        print("Altering sensor_data.distance column type to VARCHAR(2000)...")
        cur.execute("ALTER TABLE sensor_data ALTER COLUMN distance TYPE VARCHAR(2000) USING distance::varchar;")
        conn.commit()
        print("Successfully altered sensor_data.distance.")
    except Exception as e:
        print(f"Error altering sensor_data: {e}")
        conn.rollback()
        
    try:
        print("Altering live_sensor_data.distance column type to VARCHAR(2000)...")
        cur.execute("ALTER TABLE live_sensor_data ALTER COLUMN distance TYPE VARCHAR(2000) USING distance::varchar;")
        conn.commit()
        print("Successfully altered live_sensor_data.distance.")
    except Exception as e:
        print(f"Error altering live_sensor_data: {e}")
        conn.rollback()

    try:
        print("Altering device_history.distance column type to VARCHAR(2000)...")
        cur.execute("ALTER TABLE device_history ALTER COLUMN distance TYPE VARCHAR(2000) USING distance::varchar;")
        conn.commit()
        print("Successfully altered device_history.distance.")
    except Exception as e:
        print(f"Error altering device_history: {e}")
        conn.rollback()
        
    conn.close()

if __name__ == "__main__":
    alter_column()
