import psycopg2
from config import DB_CONFIG

def inspect():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    tables = ['sensor_master', 'sensor_data', 'sensor_health']
    for t in tables:
        print("="*40)
        print(f"Table: {t}")
        print("="*40)
        
        # Get columns
        cur.execute(f"""
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = %s
            ORDER BY ordinal_position;
        """, (t,))
        columns = cur.fetchall()
        for col in columns:
            print(f"Column: {col[0]} | Type: {col[1]} | Nullable: {col[2]}")
            
        # Get count
        try:
            cur.execute(f"SELECT COUNT(*) FROM {t};")
            count = cur.fetchone()[0]
            print(f"Total rows: {count}")
            
            # Show top 2 rows
            if count > 0:
                cur.execute(f"SELECT * FROM {t} LIMIT 2;")
                rows = cur.fetchall()
                print("Sample Rows:")
                for r in rows:
                    print(r)
        except Exception as e:
            print(f"Error querying table {t}: {e}")
            conn.rollback()
            
    conn.close()

if __name__ == "__main__":
    inspect()
