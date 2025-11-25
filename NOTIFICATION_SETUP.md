# Email and SMS Notification Setup Guide

This guide explains how to configure email and SMS notifications for failure time alerts.

## Email Configuration

### Gmail Setup

1. **Enable 2-Factor Authentication** on your Gmail account
2. **Generate an App Password**:
   - Go to your Google Account settings
   - Navigate to Security → 2-Step Verification → App passwords
   - Generate a new app password for "Mail"
   - Copy the 16-character password

3. **Configure in Dashboard**:
   - Open Alert Settings (⚙️ button)
   - Enable "Email Notifications"
   - Select "Gmail" as service
   - Enter your Gmail address in "Email Address / Username"
   - Paste the App Password in "App Password / Password"
   - Optionally set a "From Address"

### Custom SMTP Setup

For other email providers (Outlook, Yahoo, custom SMTP):

1. **Get SMTP Settings** from your email provider:
   - SMTP Host (e.g., smtp-mail.outlook.com)
   - SMTP Port (usually 587 for TLS or 465 for SSL)
   - Security: TLS (port 587) or SSL (port 465)

2. **Configure in Dashboard**:
   - Enable "Email Notifications"
   - Select "Custom SMTP"
   - Enter SMTP host, port, and security settings
   - Enter your email and password

## SMS Configuration (Twilio)

### Twilio Setup

1. **Create a Twilio Account**:
   - Sign up at https://www.twilio.com
   - Verify your account and get a phone number

2. **Get Your Credentials**:
   - Account SID (starts with "AC")
   - Auth Token
   - Phone Number (in E.164 format: +1234567890)

3. **Configure in Dashboard**:
   - Open Alert Settings (⚙️ button)
   - Enable "SMS Notifications"
   - Enter your Twilio Account SID
   - Enter your Twilio Auth Token
   - Enter your Twilio phone number

### Twilio Free Trial

- Twilio offers a free trial with credits
- You can send SMS to verified numbers during trial
- Check Twilio pricing for production use

## Testing Notifications

1. **Configure Email/SMS** in Alert Settings
2. **Set a low threshold** (e.g., 10 seconds)
3. **Click "Inject Chaos"** to simulate a service failure
4. **Wait for threshold** to be exceeded
5. **Check your email/SMS** for the alert

## Alert Format

### Email Alert
- **Subject**: 🚨 Alert: Service [ServiceName] Failure Exceeded Threshold
- **Body**: Includes service name, failure duration, and timestamp

### SMS Alert
- **Message**: 🚨 Alert: [ServiceName] has been failing for [Duration]. Please investigate.

## Troubleshooting

### Email Not Working
- Verify App Password is correct (for Gmail)
- Check SMTP settings are correct
- Ensure firewall allows outbound connections on SMTP port
- Check server logs for error messages

### SMS Not Working
- Verify Twilio credentials are correct
- Ensure phone number is in E.164 format (+country code)
- Check Twilio account has sufficient credits
- Verify Twilio phone number is active

### Not Receiving Alerts
- Check that email/SMS is enabled in configuration
- Verify recipient email/phone is correct
- Ensure service failure exceeds the threshold
- Check server console logs for notification status

## Security Notes

- **Never commit credentials** to version control
- **Use environment variables** for production deployments
- **Rotate passwords/tokens** regularly
- **Use App Passwords** instead of main passwords for Gmail

## Production Recommendations

1. **Use environment variables** for sensitive credentials
2. **Set up email/SMS service monitoring**
3. **Implement alert rate limiting**
4. **Use dedicated notification service accounts**
5. **Monitor notification delivery success rates**




