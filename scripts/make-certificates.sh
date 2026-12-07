#!/bin/sh
# Makes the certificates for https on a local network, where no public authority can issue one.
#
#   scripts/make-certificates.sh 10.0.0.5 ctos.example.lan
#
# Writes to certs/:
#   ca.crt       import this on every computer that opens the console
#   ca.key       signs server certificates, never share it
#   server.crt   used by nginx
#   server.key   used by nginx
#
# An existing authority is kept, so computers that already trust it need nothing new.
# The authority is limited to private IPv4 addresses and the host names given when it was made: whoever
# obtains ca.key cannot use it to impersonate public web sites.
set -eu

CA_DAYS=825
SERVER_DAYS=397 # the longest browsers accept from public authorities
KEY_CURVE=prime256v1
PRIVATE_RANGES="10.0.0.0/255.0.0.0 172.16.0.0/255.240.0.0 192.168.0.0/255.255.0.0 127.0.0.0/255.0.0.0"

if [ "$#" -eq 0 ]; then
  echo "Usage: $0 <address or host name of this machine> [more...]" >&2
  exit 1
fi

CERT_DIR="$(cd "$(dirname "$0")/.." && pwd)/certs"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
umask 077
mkdir -p "$CERT_DIR"

is_ipv4() {
  echo "$1" | grep -Eq '^([0-9]{1,3}\.){3}[0-9]{1,3}$'
}

alternative_names="DNS:localhost,IP:127.0.0.1"
host_names="localhost"
for name in "$@"; do
  if is_ipv4 "$name"; then
    alternative_names="$alternative_names,IP:$name"
  else
    alternative_names="$alternative_names,DNS:$name"
    host_names="$host_names $name"
  fi
done

name_constraints=""
for range in $PRIVATE_RANGES; do
  name_constraints="$name_constraints,permitted;IP:$range"
done
for host_name in $host_names; do
  name_constraints="$name_constraints,permitted;DNS:$host_name"
done

make_key() {
  openssl ecparam -name "$KEY_CURVE" -genkey -noout -out "$1"
}

make_authority() {
  cat > "$WORK_DIR/ca.cnf" <<CONFIG
[req]
distinguished_name = subject
x509_extensions = authority
prompt = no
[subject]
CN = ctOS local authority
[authority]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
nameConstraints = critical${name_constraints}
CONFIG
  make_key "$CERT_DIR/ca.key"
  openssl req -x509 -new -key "$CERT_DIR/ca.key" -sha256 -days "$CA_DAYS" \
    -config "$WORK_DIR/ca.cnf" -out "$CERT_DIR/ca.crt"
  chmod 0644 "$CERT_DIR/ca.crt"
}

make_server_certificate() {
  cat > "$WORK_DIR/server.cnf" <<CONFIG
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature
extendedKeyUsage = serverAuth
authorityKeyIdentifier = keyid
subjectAltName = $alternative_names
CONFIG
  make_key "$WORK_DIR/server.key"
  openssl req -new -key "$WORK_DIR/server.key" -subj "/CN=ctOS console" -out "$WORK_DIR/server.csr"
  openssl x509 -req -in "$WORK_DIR/server.csr" -CA "$CERT_DIR/ca.crt" -CAkey "$CERT_DIR/ca.key" \
    -set_serial "0x$(openssl rand -hex 16)" -sha256 -days "$SERVER_DAYS" \
    -extfile "$WORK_DIR/server.cnf" -out "$WORK_DIR/server.crt"
}

if [ -f "$CERT_DIR/ca.key" ] && [ -f "$CERT_DIR/ca.crt" ]; then
  echo "Keeping the existing authority."
else
  make_authority
fi

make_server_certificate

# Fails for a public address or a host name the existing authority was not made for. The certificates
# in use are only replaced by ones that pass.
if ! openssl verify -CAfile "$CERT_DIR/ca.crt" -purpose sslserver "$WORK_DIR/server.crt" >/dev/null; then
  echo "The authority does not allow these names. Delete $CERT_DIR to make a new one," >&2
  echo "then import the new ca.crt on every computer again. Public addresses are never allowed." >&2
  exit 1
fi

mv "$WORK_DIR/server.crt" "$WORK_DIR/server.key" "$CERT_DIR/"
chmod 0644 "$CERT_DIR/server.crt"
echo "Certificates for $alternative_names are in $CERT_DIR."
echo "Authority fingerprint:"
openssl x509 -in "$CERT_DIR/ca.crt" -noout -fingerprint -sha256
