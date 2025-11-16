// import mongoose from "mongoose";
// import dotenv from "dotenv";

const mongoose = require("mongoose");
const Chat = require("./models/chatModels");
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
require("dotenv").config(); // Load API key from .env
const { GoogleGenerativeAI } = require("@google/generative-ai");



const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/chatbotDB"; 

const connectDB = async () => {
  try {
    await mongoose.connect(mongoURI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log("MongoDB Connected...");
  } catch (error) {
    console.error("MongoDB Connection Error:", error);
    process.exit(1); // Exit if connection fails
  }
};

module.exports = connectDB;
