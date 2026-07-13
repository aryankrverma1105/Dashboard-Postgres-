import psycopg2
from config import DB_CONFIG

def get_view_defs():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    views = ['latest_sensor_data', 'live_sensor_data', 'device_history', 'dashboard_view', 'flood_dashboard_view']
    for v in views:
        try:
            cur.execute("""
                SELECT view_definition 
                FROM information_schema.views 
                WHERE table_name = %s;
            """, (v,))
            res = cur.fetchone()
            if res:
                print("="*40)
                print(f"View: {v}")
                print("="*40)
                print(res[0])
            else:
                print(f"View {v} not found or is a materialized view/table.")
        except Exception as e:
            print(f"Error getting view {v}: {e}")
            conn.rollback()
            
    conn.close()

if __name__ == "__main__":
    get_view_defs()
