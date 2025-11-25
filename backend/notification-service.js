/**
 * Notification Service - Sends email and SMS alerts
 */
const nodemailer = require('nodemailer');
const twilio = require('twilio');

class NotificationService {
  constructor() {
    this.emailTransporter = null;
    this.twilioClient = null;
    this.config = {
      email: {
        enabled: false,
        service: 'gmail', // 'gmail', 'smtp', etc.
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: {
          user: '',
          pass: ''
        },
        from: ''
      },
      sms: {
        enabled: false,
        accountSid: '',
        authToken: '',
        fromNumber: ''
      }
    };
  }

  /**
   * Initialize email transporter
   */
  initializeEmail() {
    if (!this.config.email.enabled) {
      console.log('📧 Email is disabled. Enable it in Alert Settings to send emails.');
      return false;
    }
    
    if (!this.config.email.auth.user) {
      console.warn('⚠️ Email enabled but no email address/username provided.');
      console.warn('   Please enter your email address in Alert Settings → Email Address / Username');
      return false;
    }
    
    if (!this.config.email.auth.pass) {
      console.warn('⚠️ Email enabled but no password/app password provided.');
      console.warn('   For Gmail: Use an App Password (not your regular password)');
      console.warn('   Get it from: Google Account → Security → 2-Step Verification → App passwords');
      return false;
    }

    try {
      const transportConfig = {
        auth: {
          user: this.config.email.auth.user,
          pass: this.config.email.auth.pass
        }
      };

      // If using Gmail or other service, use service name
      if (this.config.email.service === 'gmail') {
        transportConfig.service = 'gmail';
        console.log('📧 Initializing Gmail transporter...');
      } else {
        // For custom SMTP
        transportConfig.host = this.config.email.host || 'smtp.gmail.com';
        transportConfig.port = this.config.email.port || 587;
        transportConfig.secure = this.config.email.secure || false;
        console.log(`📧 Initializing SMTP transporter (${transportConfig.host}:${transportConfig.port})...`);
      }

      this.emailTransporter = nodemailer.createTransport(transportConfig);
      console.log('✅ Email transporter initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize email transporter:', error.message);
      console.error('   Check your email credentials and SMTP settings');
      this.emailTransporter = null;
      return false;
    }
  }

  /**
   * Initialize Twilio client for SMS
   */
  initializeSMS() {
    if (!this.config.sms.enabled || !this.config.sms.accountSid || !this.config.sms.authToken) {
      return false;
    }

    try {
      this.twilioClient = twilio(this.config.sms.accountSid, this.config.sms.authToken);
      return true;
    } catch (error) {
      console.error('Failed to initialize Twilio client:', error.message);
      return false;
    }
  }

  /**
   * Update notification configuration
   * @param {Object} config - Configuration object
   */
  updateConfig(config) {
    if (config.email) {
      // Merge email config, preserving nested auth object
      this.config.email = { 
        ...this.config.email, 
        ...config.email,
        // Properly merge auth if provided
        auth: config.email.auth ? { ...this.config.email.auth, ...config.email.auth } : this.config.email.auth
      };
      
      // Re-initialize email transporter if enabled
      if (this.config.email.enabled) {
        const initialized = this.initializeEmail();
        if (!initialized && this.config.email.auth.user) {
          console.warn('⚠️ Email enabled but transporter initialization failed. Check credentials.');
        }
      } else {
        // Clear transporter if email is disabled
        this.emailTransporter = null;
      }
    }
    if (config.sms) {
      this.config.sms = { ...this.config.sms, ...config.sms };
      if (this.config.sms.enabled) {
        const initialized = this.initializeSMS();
        if (!initialized && (this.config.sms.accountSid || this.config.sms.authToken)) {
          console.warn('⚠️ SMS enabled but Twilio client initialization failed. Check credentials.');
        }
      } else {
        // Clear Twilio client if SMS is disabled
        this.twilioClient = null;
      }
    }
  }

  /**
   * Get current configuration
   * @returns {Object} - Current configuration (without sensitive data)
   */
  getConfig() {
    return {
      email: {
        enabled: this.config.email.enabled,
        service: this.config.email.service,
        host: this.config.email.host,
        port: this.config.email.port,
        from: this.config.email.from,
        // Don't expose auth credentials
        authConfigured: !!this.config.email.auth.user
      },
      sms: {
        enabled: this.config.sms.enabled,
        fromNumber: this.config.sms.fromNumber,
        // Don't expose API keys
        accountSidConfigured: !!this.config.sms.accountSid
      }
    };
  }

  /**
   * Send email alert
   * @param {string} to - Recipient email address
   * @param {string} subject - Email subject
   * @param {string} message - Email body
   * @returns {Promise<boolean>} - Success status
   */
  async sendEmail(to, subject, message) {
    // Check if email is enabled
    if (!this.config.email.enabled) {
      console.log('📧 Email notifications are disabled. Enable in Alert Settings to send emails.');
      return false;
    }
    
    // Check if transporter is initialized
    if (!this.emailTransporter) {
      console.log('📧 Email transporter not initialized. Check your email credentials:');
      console.log('   - Email enabled:', this.config.email.enabled);
      console.log('   - Email user:', this.config.email.auth.user ? '✓ Set' : '✗ Missing');
      console.log('   - Email password:', this.config.email.auth.pass ? '✓ Set' : '✗ Missing');
      console.log('   Would send email to:', to);
      console.log('   Subject:', subject);
      return false;
    }

    try {
      const from = this.config.email.from || this.config.email.auth.user;
      if (!from) {
        console.error('❌ Cannot send email: No "from" address configured');
        return false;
      }
      
      const mailOptions = {
        from: from,
        to: to,
        subject: subject,
        text: message,
        html: `<div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #dc2626;">🚨 Service Failure Alert</h2>
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; border-left: 4px solid #dc2626;">
            <pre style="white-space: pre-wrap; font-family: monospace;">${message}</pre>
          </div>
        </div>`
      };

      const info = await this.emailTransporter.sendMail(mailOptions);
      console.log('✅ Email sent successfully:', info.messageId);
      console.log('   To:', to);
      console.log('   From:', from);
      return true;
    } catch (error) {
      console.error('❌ Failed to send email:', error.message);
      console.error('   Error details:', error.code || 'Unknown error');
      if (error.response) {
        console.error('   SMTP response:', error.response);
      }
      return false;
    }
  }

  /**
   * Send SMS alert
   * @param {string} to - Recipient phone number (E.164 format: +1234567890)
   * @param {string} message - SMS message
   * @returns {Promise<boolean>} - Success status
   */
  async sendSMS(to, message) {
    if (!this.config.sms.enabled || !this.twilioClient) {
      console.log('📱 SMS not configured. Would send SMS to:', to);
      console.log('   Message:', message);
      return false;
    }

    try {
      const result = await this.twilioClient.messages.create({
        body: message,
        from: this.config.sms.fromNumber,
        to: to
      });
      console.log('✅ SMS sent successfully:', result.sid);
      return true;
    } catch (error) {
      console.error('❌ Failed to send SMS:', error.message);
      return false;
    }
  }

  /**
   * Send failure time alert (both email and SMS if configured)
   * @param {string} recipientName - Recipient name
   * @param {string} recipientEmail - Recipient email
   * @param {string} recipientPhone - Recipient phone
   * @param {string} serviceName - Service that failed
   * @param {number} duration - Failure duration in milliseconds
   * @param {string} formattedDuration - Formatted duration string
   * @returns {Promise<Object>} - Results of sending notifications
   */
  async sendFailureAlert(recipientName, recipientEmail, recipientPhone, serviceName, duration, formattedDuration) {
    const subject = `🚨 Alert: Service ${serviceName} Failure Exceeded Threshold`;
    const message = `Service Failure Alert

Service: ${serviceName}
Failure Duration: ${formattedDuration}
Threshold Exceeded: Yes

The service ${serviceName} has been failing for ${formattedDuration}, which exceeds the configured threshold.

Please investigate and take appropriate action.

Timestamp: ${new Date().toISOString()}`;

    const results = {
      email: false,
      sms: false
    };

    // Send email if recipient email is provided
    if (recipientEmail) {
      results.email = await this.sendEmail(recipientEmail, subject, message);
    }

    // Send SMS if recipient phone is provided
    if (recipientPhone) {
      // Format phone number if needed (add + if not present)
      const formattedPhone = recipientPhone.startsWith('+') ? recipientPhone : `+${recipientPhone}`;
      const smsMessage = `🚨 Alert: ${serviceName} has been failing for ${formattedDuration}. Please investigate.`;
      results.sms = await this.sendSMS(formattedPhone, smsMessage);
    }

    return results;
  }
}

module.exports = NotificationService;

