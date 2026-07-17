/**
 * Name of the unmanaged sentinel table that stamps a database as the demo
 * environment. It is created/populated deliberately against the demo database
 * (see the API README) and is NOT a MikroORM entity, so `clearDatabase()` (which truncates
 * mapped entities only) leaves it intact across restores. The restore endpoint
 * refuses to run unless this table holds at least one row, guaranteeing the
 * feature can never wipe a database that was not explicitly marked as demo —
 * regardless of how `NODE_ENV` is configured.
 */
export const DEMO_MARKER_TABLE = 'demo_environment_marker'
