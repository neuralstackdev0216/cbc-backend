
import User from "../models/user.js";
import OTP from "../models/otp.js";
import bcrypt from "bcrypt";
import { randomInt, createHmac, timingSafeEqual } from "node:crypto";

import { generateToken } from "../utils/generateToken.js";
import { sendMail } from "../utils/mailer.js";
import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client();

const normalizeEmail = (email) =>
  String(email || "").trim().toLowerCase();

const validEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  Buffer.byteLength(password, "utf8") <= 72;


// Generate OTP hash
function otpHash(email, otp) {
  return createHmac("sha256", process.env.SECRET_KEY)
    .update(`${email}:${otp}`)
    .digest("hex");
}


// Return safe user information
function publicUser(user) {
  return {
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    img: user.img,
    isGoogleAccount: Boolean(user.googleId),
    hasPassword: user.hasPassword ?? !user.googleId
  };
}


// Register user
export async function createUser(req, res) {
  try {

    const {
      firstName,
      lastName,
      password
    } = req.body;

    const email = normalizeEmail(req.body.email);
    const role = req.body.role || "customer";

    if (
      !validEmail(email) ||
      !String(firstName || "").trim() ||
      !String(lastName || "").trim() ||
      !validPassword(password)
    ) {
      return res.status(400).json({
        message: "Invalid registration details. Password must contain at least 8 characters and must not exceed 72 UTF-8 bytes."
      });
    }

    if (!["customer", "admin"].includes(role)) {
      return res.status(400).json({
        message: "Invalid user role"
      });
    }

    if (role === "admin" && req.user?.role !== "admin") {
      return res.status(403).json({
        message: "Only administrators can create admin accounts"
      });
    }

    const existing = await User.findOne({ email });

    if (existing) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await User.create({
      email,
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      password: hashedPassword,
      role,
      hasPassword: true
    });

    return res.status(201).json({
      message: "User created successfully"
    });

  } catch (error) {

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      message: "Registration failed"
    });

  }
}


// Login using email and password
export async function loginUser(req, res) {
  try {

    const email = normalizeEmail(req.body.email);
    const password = req.body.password;

    if (!validEmail(email) || typeof password !== "string") {
      return res.status(400).json({
        message: "Valid email and password are required"
      });
    }

    const user = await User.findOne({ email });

    if (!user || user.isBlocked) {
      return res.status(401).json({
        message: "Invalid credentials or account unavailable"
      });
    }

    // Prevent password login for Google-only accounts
    if ((user.hasPassword ?? !user.googleId) === false) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    const matches = await bcrypt.compare(
      password,
      user.password
    );

    if (!matches) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    return res.json({
      message: "Login successful",
      token: generateToken(user),
      role: user.role
    });

  } catch (error) {

    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Login failed"
    });

  }
}


// Login or register using Google
export async function loginWithGoogle(req, res) {
  try {

    const { credential } = req.body;

    if (!credential || typeof credential !== "string") {
      return res.status(400).json({
        message: "Google credential is required"
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        message: "Google login is not configured"
      });
    }

    // Verify Google ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const profile = ticket.getPayload();

    if (!profile?.sub || !profile.email_verified || !profile.email) {
      return res.status(401).json({
        message: "Invalid Google account"
      });
    }

    const email = normalizeEmail(profile.email);

    // Find an existing linked Google account
    let user = await User.findOne({
      googleId: profile.sub
    });

    if (!user) {

      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return res.status(409).json({
          message: "Email already registered. Please sign in using your password."
        });
      }

      // Register a new Google customer
      user = await User.create({
        googleId: profile.sub,
        email,
        firstName: profile.given_name || "Google",
        lastName: profile.family_name || "User",
        password: await bcrypt.hash(
          cryptoRandomPassword(),
          12
        ),
        role: "customer",
        img: profile.picture || undefined,
        hasPassword: false
      });

    }

    // Only allow active customer accounts
    if (user.isBlocked || user.role !== "customer") {
      return res.status(403).json({
        message: "Account unavailable or blocked"
      });
    }

    // Generate application JWT
    return res.json({
      message: "Login successful",
      token: generateToken(user),
      role: user.role
    });

  } catch (error) {

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Account already exists. Please try signing in again."
      });
    }

    console.error("Google authentication failed");

    return res.status(401).json({
      message: "Google authentication failed"
    });

  }
}


// Generate internal random password for Google accounts
function cryptoRandomPassword() {

  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let result = "";

  for (let i = 0; i < 40; i++) {
    result += chars[randomInt(chars.length)];
  }

  return result;

}


// Send password reset OTP
export async function sendOTP(req, res) {
  try {

    const email = normalizeEmail(req.body.email);

    if (!validEmail(email)) {
      return res.status(400).json({
        message: "Valid email is required"
      });
    }

    const genericMessage =
      "If the account exists, a reset code will be sent.";

    const user = await User.findOne({ email });

    if (!user || user.isBlocked) {
      return res.json({
        message: genericMessage
      });
    }

    const existing = await OTP.findOne({ email });

    if (
      existing &&
      Date.now() - existing.createdAt.getTime() < 60000
    ) {
      return res.status(429).json({
        message: "Please wait before requesting another code"
      });
    }

    const code = String(randomInt(100000, 1000000));

    await OTP.findOneAndUpdate(
      { email },
      {
        $set: {
          otpHash: otpHash(email, code),
          attempts: 0,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
          createdAt: new Date()
        }
      },
      {
        upsert: true,
        new: true
      }
    );

    const sent = await sendMail({
      to: email,
      subject: "NovaMobiles password reset",
      text: `Your password reset code is ${code}. It expires in 10 minutes.`
    });

    if (!sent) {

      await OTP.deleteOne({
        email,
        otpHash: otpHash(email, code)
      });

      return res.status(503).json({
        message: "Unable to send reset email"
      });

    }

    return res.json({
      message: genericMessage
    });

  } catch (error) {

    console.error("OTP request error:", error.message);

    return res.status(500).json({
      message: "Unable to process password reset request"
    });

  }
}


// Reset password or set a password for a Google account
export async function resetPassword(req, res) {
  try {

    const email = normalizeEmail(req.body.email);
    const code = String(req.body.otp || "");
    const password = req.body.password;

    if (
      !validEmail(email) ||
      !/^\d{6}$/.test(code) ||
      !validPassword(password)
    ) {
      return res.status(400).json({
        message: "Invalid reset details. Password must contain at least 8 characters and must not exceed 72 UTF-8 bytes."
      });
    }

    const record = await OTP.findOneAndUpdate(
      {
        email,
        attempts: { $lt: 5 },
        expiresAt: { $gt: new Date() }
      },
      {
        $inc: {
          attempts: 1
        }
      },
      {
        new: true
      }
    );

    if (!record) {
      return res.status(400).json({
        message: "Code expired, invalid, or attempts exceeded"
      });
    }

    const supplied = Buffer.from(
      otpHash(email, code),
      "hex"
    );

    const expected = Buffer.from(
      record.otpHash,
      "hex"
    );

    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return res.status(400).json({
        message: "Invalid reset code"
      });
    }

    // Consume the OTP before changing the password
    const consumed = await OTP.findOneAndDelete({
      _id: record._id,
      otpHash: record.otpHash,
      expiresAt: { $gt: new Date() }
    });

    if (!consumed) {
      return res.status(400).json({
        message: "Reset code is no longer valid"
      });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      12
    );

    // Enable password login after successful OTP verification
    const updated = await User.updateOne(
      {
        email,
        isBlocked: false
      },
      {
        $set: {
          password: hashedPassword,
          hasPassword: true
        }
      }
    );

    if (updated.matchedCount !== 1) {
      return res.status(400).json({
        message: "Account unavailable"
      });
    }

    return res.json({
      message: "Password reset successfully"
    });

  } catch (error) {

    console.error("Password reset error:", error.message);

    return res.status(500).json({
      message: "Password reset failed"
    });

  }
}


// Get authenticated user information
export async function getUser(req, res) {

  if (!req.user) {
    return res.status(401).json({
      message: "Unauthorized"
    });
  }

  try {

    const user = await User.findOne({
      email: req.user.email,
      isBlocked: false
    });

    if (!user) {
      return res.status(404).json({
        message: "Account unavailable"
      });
    }

    return res.json(publicUser(user));

  } catch (error) {

    console.error("Get user error:", error.message);

    return res.status(500).json({
      message: "Failed to load user profile"
    });

  }
}


// Check administrator role
export function isAdmin(req) {
  return req.user?.role === "admin";
}


// Get all users - Admin only
export async function getAllUsers(req, res) {

  if (!isAdmin(req)) {
    return res.status(403).json({
      message: "Not authorized"
    });
  }

  try {

    const users = await User.find().select("-password");

    return res.json({
      users
    });

  } catch (error) {

    return res.status(500).json({
      message: "Failed to fetch users"
    });

  }
}


// Block or unblock a customer - Admin only
export async function changeUserBlockStatus(req, res) {

  if (!isAdmin(req)) {
    return res.status(403).json({
      message: "Not authorized"
    });
  }

  if (typeof req.body.isBlocked !== "boolean") {
    return res.status(400).json({
      message: "isBlocked must be true or false"
    });
  }

  try {

    const email = normalizeEmail(req.params.email);

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    if (user.role === "admin") {
      return res.status(403).json({
        message: "Admin accounts cannot be blocked"
      });
    }

    user.isBlocked = req.body.isBlocked;

    await user.save();

    return res.json({
      message: user.isBlocked
        ? "User blocked"
        : "User unblocked"
    });

  } catch (error) {

    return res.status(500).json({
      message: "Failed to update user"
    });

  }
}


// Update authenticated user profile
export async function updateProfile(req, res) {
  try {

    if (!req.user) {
      return res.status(401).json({
        message: "Please log in"
      });
    }

    const {
      firstName,
      lastName,
      img
    } = req.body || {};

    // Validate first name and last name
    if (
      typeof firstName !== "string" ||
      typeof lastName !== "string" ||
      !firstName.trim() ||
      !lastName.trim() ||
      firstName.trim().length > 50 ||
      lastName.trim().length > 50
    ) {
      return res.status(400).json({
        message: "First name and last name must contain 1-50 characters"
      });
    }

    // Only allow approved fields to be updated
    const updates = {
      firstName: firstName.trim(),
      lastName: lastName.trim()
    };

    // Optional profile image
    if (img !== undefined) {

      if (
        typeof img !== "string" ||
        img.length > 2048
      ) {
        return res.status(400).json({
          message: "Invalid profile image"
        });
      }

      const imageUrl = img.trim();

      if (imageUrl !== "") {

        try {

          const parsedUrl = new URL(imageUrl);

          if (
            parsedUrl.protocol !== "https:" ||
            parsedUrl.username ||
            parsedUrl.password
          ) {
            throw new Error("Invalid image URL");
          }

        } catch {

          return res.status(400).json({
            message: "Profile image must be a valid HTTPS URL"
          });

        }

      }

      updates.img = imageUrl;

    }

    // Update only the authenticated user's account
    const updatedUser = await User.findOneAndUpdate(
      {
        email: req.user.email,
        isBlocked: false
      },
      {
        $set: updates
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!updatedUser) {
      return res.status(404).json({
        message: "Account unavailable"
      });
    }

    return res.status(200).json({
      message: "Profile updated successfully",
      user: publicUser(updatedUser)
    });

  } catch (error) {

    console.error("Profile update error:", error.message);

    return res.status(500).json({
      message: "Failed to update profile"
    });

  }
}


// Change authenticated user's password
export async function changePassword(req, res) {
  try {

    if (!req.user) {
      return res.status(401).json({
        message: "Please log in"
      });
    }

    const {
      currentPassword,
      newPassword
    } = req.body || {};

    // Validate current password
    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      currentPassword.length > 128
    ) {
      return res.status(400).json({
        message: "Current password is required"
      });
    }

    // Validate new password
    if (!validPassword(newPassword)) {
      return res.status(400).json({
        message: "New password must contain at least 8 characters and must not exceed 72 UTF-8 bytes"
      });
    }

    // Find the authenticated user
    const user = await User.findOne({
      email: req.user.email,
      isBlocked: false
    });

    if (!user) {
      return res.status(404).json({
        message: "Account unavailable"
      });
    }

    // Google-only accounts must set a password using OTP first
    if ((user.hasPassword ?? !user.googleId) === false) {
      return res.status(400).json({
        message: "Please set a password using email verification first"
      });
    }

    // Verify the current password
    const matches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!matches) {
      return res.status(400).json({
        message: "Current password is incorrect"
      });
    }

    // Prevent reuse of the current password
    const samePassword = await bcrypt.compare(
      newPassword,
      user.password
    );

    if (samePassword) {
      return res.status(400).json({
        message: "New password must be different from the current password"
      });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // Update password safely
    const result = await User.updateOne(
      {
        _id: user._id,
        password: user.password,
        isBlocked: false
      },
      {
        $set: {
          password: hashedPassword
        }
      }
    );

    if (result.matchedCount !== 1) {
      return res.status(409).json({
        message: "Account changed. Please try again"
      });
    }

    // Remove any outstanding password reset OTP
    await OTP.deleteOne({
      email: user.email
    });

    return res.status(200).json({
      message: "Password changed successfully"
    });

  } catch (error) {

    console.error("Change password error:", error.message);

    return res.status(500).json({
      message: "Failed to change password"
    });

  }
}
