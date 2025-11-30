# Deployment Fix for "undefined" Error

## Problem Summary
The frontend was showing "I apologize, but I encountered an error: undefined" when submitting requests. This occurred because:
1. The backend server couldn't connect to the ML Core service
2. Error messages weren't being properly propagated

## Critical Environment Variable

### On Render (Backend Server)
You **MUST** set this environment variable for your backend service:

```
PYTHON_API_BASE=https://macrowise-prototype.onrender.com
```

### Steps to Add Environment Variable in Render:

1. Go to [Render Dashboard](https://dashboard.render.com/)
2. Select your **backend service** (investing-agent-prototype)
3. Go to the **Environment** tab
4. Click **Add Environment Variable**
5. Add:
   - **Key**: `PYTHON_API_BASE`
   - **Value**: `https://macrowise-prototype.onrender.com`
6. Click **Save Changes**
7. The service will automatically redeploy

### Verifying the Fix

After setting the environment variable and redeploying:

1. Wait for the backend service to finish deploying
2. Check the logs for: `[PYTHON API] Calling: https://macrowise-prototype.onrender.com/...`
3. Test the frontend by submitting a prompt
4. You should now see actual error messages instead of "undefined" if there are any issues

## Code Changes Made

### 1. Backend (`server/utils/apiCaller.js`)
- Added comprehensive error handling
- Added detailed logging for debugging
- Added 5-minute timeout for ML operations
- Improved error messages based on error types

### 2. Frontend (`client/src/utils/api.ts`)
- Enhanced error extraction logic
- Always ensures a meaningful error message is shown
- Handles multiple error scenarios (network, server, unknown)

## Deployment Steps

1. **Commit and push the code changes:**
   ```bash
   git add .
   git commit -m "Fix undefined error with better error handling"
   git push origin main
   ```

2. **Set the environment variable** on Render (as described above)

3. **Redeploy services:**
   - Backend will auto-deploy when you push or set the env var
   - Frontend on Vercel will auto-deploy when you push

4. **Monitor logs:**
   - Check Render backend logs for `[PYTHON API]` messages
   - Verify it's calling the correct ML Core URL

## Testing

After deployment:
1. Open your frontend: https://investing-agent-prototype.vercel.app
2. Submit a test prompt
3. If ML Core is down, you should see:
   - "Cannot connect to ML service at https://macrowise-prototype.onrender.com..."
4. If ML Core returns an error, you should see the actual error message
5. If everything works, you should see the analysis results

## Additional Environment Variables

Make sure these are also set on your backend:

```
OPENAI_API_KEY=<your-openai-api-key>
MONGODB_URI=<your-mongodb-uri>
FIREBASE_PROJECT_ID=<your-firebase-project-id>
FIREBASE_PRIVATE_KEY=<your-firebase-private-key>
FIREBASE_CLIENT_EMAIL=<your-firebase-client-email>
```

## Common Issues

### Issue: Still seeing "undefined"
- **Solution**: Ensure `PYTHON_API_BASE` is set correctly
- Check backend logs for the actual URL being called

### Issue: "ML service unavailable"
- **Solution**: Verify ML Core is running on Render
- Check: https://macrowise-prototype.onrender.com (should return 200 OK)

### Issue: Timeout errors
- **Solution**: ML analysis can take time. We've set a 5-minute timeout.
- Consider optimizing ML code or adding a loading indicator

## Support

If issues persist:
1. Check backend logs on Render
2. Check ML Core logs on Render
3. Check browser console for frontend errors
4. Verify all services are running (not asleep on free tier)
