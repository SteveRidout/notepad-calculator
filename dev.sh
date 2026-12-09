DB_HOST=${DB_HOST:-127.0.0.1}
DB_PORT=${DB_PORT:-5433}
export DB_HOST DB_PORT

if ! nc -z "$DB_HOST" "$DB_PORT"; then
  echo "Postgres is not reachable at $DB_HOST:$DB_PORT."
  echo "Start the database and verify DB_HOST and DB_PORT."
  exit 1
fi

node server/node_modules/.bin/multiexec \
  "cd server && NODE_ENV=development npx webpack -w" \
  "cd web && NODE_ENV=development npx webpack -w" \
  "cd server && NODE_ENV=development npx nodemon --enable-source-maps dist/serverBundle.js"
