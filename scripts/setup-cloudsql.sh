#!/usr/bin/env bash
# Cloud SQL Setup Script for HI-TECH College Portal
# This script helps set up Google Cloud SQL for PostgreSQL

set -e

PROJECT_ID="${1:-}"
REGION="${2:-us-central1}"
INSTANCE_NAME="${3:-hitech-college-db}"
DB_NAME="${4:-hitech_college}"
DB_USER="${5:-postgres}"

if [ -z "$PROJECT_ID" ]; then
  echo "Usage: $0 <PROJECT_ID> [REGION] [INSTANCE_NAME] [DB_NAME] [DB_USER]"
  echo "Example: $0 my-gcp-project us-central1 hitech-college-db hitech_college postgres"
  exit 1
fi

echo "Setting up Cloud SQL for PostgreSQL..."
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo "Instance: $INSTANCE_NAME"
echo "Database: $DB_NAME"
echo "User: $DB_USER"

# Enable required APIs
echo "Enabling required APIs..."
gcloud services enable sqladmin.googleapis.com --project="$PROJECT_ID"

# Create Cloud SQL instance
echo "Creating Cloud SQL instance..."
gcloud sql instances create "$INSTANCE_NAME" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --database-version=POSTGRES_15 \
  --tier=db-f1-micro \
  --storage-type=SSD \
  --storage-size=10GB \
  --storage-auto-increase \
  --backup-start-time=03:00 \
  --enable-bin-log \
  --deletion-protection \
  --no-assign-ip \
  --network=default

# Set root password
echo "Setting root password..."
ROOT_PASSWORD=$(openssl rand -base64 32)
gcloud sql users set-password postgres \
  --project="$PROJECT_ID" \
  --instance="$INSTANCE_NAME" \
  --password="$ROOT_PASSWORD"

echo "Root password: $ROOT_PASSWORD"
echo "SAVE THIS PASSWORD SECURELY!"

# Create database
echo "Creating database..."
gcloud sql databases create "$DB_NAME" \
  --project="$PROJECT_ID" \
  --instance="$INSTANCE_NAME"

# Create application user
echo "Creating application user..."
DB_PASSWORD=$(openssl rand -base64 32)
gcloud sql users create "$DB_USER" \
  --project="$PROJECT_ID" \
  --instance="$INSTANCE_NAME" \
  --password="$DB_PASSWORD"

echo "Application user password: $DB_PASSWORD"
echo "SAVE THIS PASSWORD SECURELY!"

# Get connection name
CONNECTION_NAME=$(gcloud sql instances describe "$INSTANCE_NAME" \
  --project="$PROJECT_ID" \
  --format="value(connectionName)")

echo ""
echo "=========================================="
echo "Cloud SQL Setup Complete!"
echo "=========================================="
echo ""
echo "Add these to your .env file:"
echo ""
echo "CLOUD_SQL_CONNECTION_NAME=$CONNECTION_NAME"
echo "SQL_USER=$DB_USER"
echo "SQL_PASSWORD=$DB_PASSWORD"
echo "SQL_DB_NAME=$DB_NAME"
echo "SQL_ADMIN_USER=postgres"
echo "SQL_ADMIN_PASSWORD=$ROOT_PASSWORD"
echo "CLOUD_SQL_IP_TYPE=PRIVATE"
echo ""
echo "Connection name: $CONNECTION_NAME"
echo ""
echo "To run migrations:"
echo "  npm run db:push"
echo ""
echo "To connect via Cloud SQL Proxy (for local development):"
echo "  cloud-sql-proxy $CONNECTION_NAME --port=5432"
echo ""
echo "Then update .env with:"
echo "  SQL_HOST=localhost"
echo "  SQL_USER=$DB_USER"
echo "  SQL_PASSWORD=$DB_PASSWORD"
echo "  SQL_DB_NAME=$DB_NAME"