import psycopg2
from config import DB_CONFIG

def check_data_ranges():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    print("Unique distances:")
    cur.execute("SELECT distance, count(*) FROM sensor_data GROUP BY distance ORDER BY distance;")
    for r in cur.fetchall():
        print(f"Distance: {r[0]} | Count: {r[1]}")
        
    print("\nNon-null current_levels:")
    cur.execute("SELECT current_level, count(*) FROM sensor_data WHERE current_level IS NOT NULL GROUP BY current_level;")
    for r in cur.fetchall():
        print(f"Level: {r[0]} | Count: {r[1]}")
        
    print("\nNon-null current_level_percent:")
    cur.execute("SELECT current_level_percent, count(*) FROM sensor_data WHERE current_level_percent IS NOT NULL GROUP BY current_level_percent;")
    for r in cur.fetchall():
        print(f"Percent: {r[0]} | Count: {r[1]}")

    print("\nTotal records in sensor_data:", )
    cur.execute("SELECT count(*) FROM sensor_data;")
    print(cur.fetchone()[0])
    
    conn.close()

if __name__ == "__main__":
    check_data_ranges()
