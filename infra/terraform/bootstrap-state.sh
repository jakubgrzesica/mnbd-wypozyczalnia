#!/usr/bin/env bash
# One-time setup of the remote Terraform state (resource group + storage account + container).
# Kept outside Terraform on purpose: `terraform destroy` of the app must never remove its own state.
set -euo pipefail

LOCATION="${LOCATION:-swedencentral}"
RG="${RG:-rg-mnbd-tfstate}"
CONTAINER="tfstate"
SUBSCRIPTION_ID="$(az account show --query id -o tsv)"

az group create --name "$RG" --location "$LOCATION" --tags project=mnbd purpose=tfstate -o none

# storage account names are global: reuse an existing one in the group or create a new one
SA="$(az storage account list -g "$RG" --query '[0].name' -o tsv)"
if [ -z "$SA" ]; then
  SA="stmnbdtf$(printf '%06d' $(( (RANDOM * 32768 + RANDOM) % 1000000 )))"
  az storage account create --name "$SA" --resource-group "$RG" --location "$LOCATION" \
    --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 \
    --allow-blob-public-access false --https-only true -o none
fi

az storage account blob-service-properties update --account-name "$SA" -g "$RG" --enable-versioning true -o none
az storage container create --name "$CONTAINER" --account-name "$SA" --auth-mode key -o none

cat > "$(dirname "$0")/backend.hcl" <<EOF
subscription_id      = "$SUBSCRIPTION_ID"
resource_group_name  = "$RG"
storage_account_name = "$SA"
container_name       = "$CONTAINER"
key                  = "mnbd.tfstate"
EOF

echo "Remote state ready: $SA/$CONTAINER (backend.hcl written)"
