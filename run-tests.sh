#!/bin/bash

echo "======================================"
echo "Running Discord Clone Tests"
echo "======================================"

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Track overall results
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to run tests for a service
run_service_tests() {
    local service_name=$1
    local service_dir=$2
    
    echo ""
    echo -e "${YELLOW}Running tests for $service_name...${NC}"
    echo "--------------------------------------"
    
    cd "$service_dir" || exit 1
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        echo "Installing dependencies for $service_name..."
        npm install --silent
    fi
    
    # Run tests
    npm test -- --passWithNoTests --silent 2>&1
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ $service_name tests PASSED${NC}"
        ((PASSED_TESTS++))
    else
        echo -e "${RED}✗ $service_name tests FAILED${NC}"
        ((FAILED_TESTS++))
    fi
    
    ((TOTAL_TESTS++))
    cd - > /dev/null || exit 1
}

# Run tests for each service
run_service_tests "User Service" "services/user-service"
run_service_tests "Chat Service" "services/chat-service"
run_service_tests "Real-time Service" "services/realtime-service"
run_service_tests "Media Service" "services/media-service"

# Summary
echo ""
echo "======================================"
echo "Test Summary"
echo "======================================"
echo -e "Total Services: $TOTAL_TESTS"
echo -e "${GREEN}Passed: $PASSED_TESTS${NC}"
echo -e "${RED}Failed: $FAILED_TESTS${NC}"
echo ""

if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}All tests passed! ✓${NC}"
    exit 0
else
    echo -e "${RED}Some tests failed. ✗${NC}"
    exit 1
fi