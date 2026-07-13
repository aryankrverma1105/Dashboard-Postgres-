import psycopg2
from config import DB_CONFIG

def print_samples():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    # 1. Print sensor_data columns and a sample row
    cur.execute("SELECT * FROM sensor_data LIMIT 1;")
    row = cur.fetchone()
    if row:
        colnames = [desc[0] for desc in cur.description]
        print("sensor_data row:")
        for col, val in zip(colnames, row):
            print(f"  {col}: {val} ({type(val)})")
            
    # 2. Print sensor_health columns and a sample row
    cur.execute("SELECT * FROM sensor_health LIMIT 1;")
    row = cur.fetchone()
    if row:
        colnames = [desc[0] for desc in cur.description]
        print("\nsensor_health row:")
        for col, val in zip(colnames, row):
            print(f"  {col}: {val} ({type(val)})")

    # 3. Print sensor_master columns and a sample row
    cur.execute("SELECT * FROM sensor_master LIMIT 1;")
    row = cur.fetchone()
    if row:
        colnames = [desc[0] for desc in cur.description]
        print("\nsensor_master row:")
        for col, val in zip(colnames, row):
            print(f"  {col}: {val} ({type(val)})")

    conn.close()

if __name__ == "__main__":
    print_samples()
