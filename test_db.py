from database import *

print("=" * 50)
print("Latest Sensor Data")
print("=" * 50)
print(get_latest_sensor_data())

print()

print("=" * 50)
print("Latest Sensor Health")
print("=" * 50)
print(get_latest_sensor_health())

print()

print("=" * 50)
print("All Sensor Data")
print("=" * 50)
print(get_all_sensor_data().head())

print()

print("=" * 50)
print("All Sensor Health")
print("=" * 50)
print(get_all_sensor_health().head())