import psycopg2
from config import DB_CONFIG

def check_new_format():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    print("Checking for rows with non-null s_c or s_i in sensor_data:")
    cur.execute("SELECT * FROM sensor_data WHERE s_c IS NOT NULL OR s_i IS NOT NULL LIMIT 5;")
    rows = cur.fetchall()
    for r in rows:
        print(r)
        
    print("\nChecking sensor_health for battery values (> 0):")
    cur.execute("SELECT * FROM sensor_health WHERE battery > 0 LIMIT 5;")
    rows = cur.fetchall()
    for r in rows:
        print(r)
        
    conn.close()

if __name__ == "__main__":
    check_new_format()
