#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Instala o Node.js 20 ou superior."; exit 1; }
echo "Abre http://localhost:${PORT:-3000} no navegador."
exec node server/index.js
