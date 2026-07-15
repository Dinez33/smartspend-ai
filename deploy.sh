#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

# Configuration variables - CHANGE THESE FOR YOUR ENVIRONMENT
PROJECT_ID="YOUR_GCP_PROJECT_ID"
REGION="asia-south1"   # Mumbai region is perfect for Indian audience context
REPO_NAME="smartspend-repo"
IMAGE_NAME="smartspend-app"
SECRET_NAME="GROQ_API_KEY"  

echo "========================================================="
echo "   SmartSpend AI - Google Cloud Run Deployment Automator     "
echo "========================================================="

# Check if project ID is configured
if [ "$PROJECT_ID" == "YOUR_GCP_PROJECT_ID" ]; then
    echo "ERROR: Please edit deploy.sh and replace 'YOUR_GCP_PROJECT_ID' with your actual GCP Project ID."
    exit 1
fi

echo "Step 1: Setting active GCP project to $PROJECT_ID..."
gcloud config set project $PROJECT_ID

echo "Step 2: Enabling required Google Cloud APIs..."
gcloud services enable \
    run.googleapis.com \
    artifactregistry.googleapis.com \
    secretmanager.googleapis.com \
    builds.googleapis.com

# Create Artifact Registry Repository if it does not exist
echo "Step 3: Checking Artifact Registry repository..."
if ! gcloud artifacts repositories describe $REPO_NAME --location=$REGION &>/dev/null; then
    echo "Creating repository $REPO_NAME in region $REGION..."
    gcloud artifacts repositories create $REPO_NAME \
        --repository-format=docker \
        --location=$REGION \
        --description="Repository for SmartSpend container images"
else
    echo "Repository $REPO_NAME already exists."
fi

# Submit Build to Cloud Build (Serverless docker build)
echo "Step 4: Submitting build to Google Cloud Build..."
IMAGE_URL="$REGION-docker.pkg.dev/$PROJECT_ID/$REPO_NAME/$IMAGE_NAME:latest"
gcloud builds submit --tag $IMAGE_URL .

# Check if the secret already exists in Secret Manager
echo "Step 5: Verifying Groq API Key secret in Secret Manager..."
if ! gcloud secrets describe $SECRET_NAME &>/dev/null; then
    echo "WARNING: Secret '$SECRET_NAME' was not found in Secret Manager!"
    echo "Please run the following command to store your Groq API Key securely before deployment:"
    echo "  echo -n \"your_actual_api_key\" | gcloud secrets create $SECRET_NAME --data-file=-"
    echo ""
    read -p "Have you already created the secret? (y/n) " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Please configure the secret and rerun this deployment script."
        exit 1
    fi
fi

# Deploying to Cloud Run
echo "Step 6: Deploying container to Google Cloud Run..."
gcloud run deploy SmartSpend-app \
    --image=$IMAGE_URL \
    --region=$REGION \
    --platform=managed \
    --allow-unauthenticated \
    --update-secrets=GROQ_API_KEY=$SECRET_NAME:latest

echo "========================================================="
echo "🎉 Deployment successful!"
echo "Your app is live! Run the following command to fetch the URL if not printed above:"
echo "gcloud run services describe SmartSpend-app --region=$REGION --format='value(status.url)'"
echo "========================================================="
