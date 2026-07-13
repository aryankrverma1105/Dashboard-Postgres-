import psycopg2
from config import DB_CONFIG

def inspect_all():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    cur.execute("""
        SELECT table_name, column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position;
    """)
    rows = cur.fetchall()
    print("ALL Columns across all tables:")
    current_table = ""
    for r in rows:
        if r[0] != current_table:
            current_table = r[0]
            print(f"\nTable: {current_table}")
            print("-" * 30)
        print(f" - {r[1]} ({r[2]})")
        
    conn.close()

if __name__ == "__main__":
    inspect_all()
