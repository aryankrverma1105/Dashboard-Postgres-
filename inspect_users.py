import psycopg2
from config import DB_CONFIG

def inspect_users():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    t = 'users'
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
    cur.execute(f"SELECT COUNT(*) FROM {t};")
    count = cur.fetchone()[0]
    print(f"Total rows: {count}")
    
    # Show top 5 rows (without printing passwords, maybe just headers and role)
    if count > 0:
        cur.execute(f"SELECT * FROM {t} LIMIT 5;")
        rows = cur.fetchall()
        print("Sample Rows:")
        for r in rows:
            print(r)
            
    conn.close()

if __name__ == "__main__":
    inspect_users()
