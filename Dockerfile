# Stage 1: Build the React frontend using Node
FROM node:20-slim AS frontend-builder
WORKDIR /app

# Copy dependency configs and install
COPY frontend/package*.json ./
RUN npm install

# Copy source and build static assets
COPY frontend/ ./
RUN npm run build

# Stage 2: Create the Python production environment
FROM python:3.11-slim
WORKDIR /workspace

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8080

# Install compiling tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend files
COPY app/ app/

# Copy compiled frontend assets from Stage 1 into workspace
COPY --from=frontend-builder /app/dist /workspace/frontend/dist

EXPOSE 8080

# Start server using Uvicorn
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
