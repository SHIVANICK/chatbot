import express from "express";
import mongoose from "mongoose";
import bodyParser from "body-parser";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import axios from "axios";
import * as cheerio from "cheerio";

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());
const __dirname = path.resolve();
app.use(express.static(path.join(__dirname, "public")));

mongoose.connect("mongodb://127.0.0.1:27017/chatbotDB2", { 
  useNewUrlParser: true, 
  useUnifiedTopology: true 
})
.then(() => console.log("✅ MongoDB Connected Successfully"))
.catch(err => {
  console.error("❌ MongoDB Connection Error:", err);
  process.exit(1); // Exit if MongoDB connection fails
});

const User = mongoose.model("users", new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    chatHistory: [{ 
      role: String, 
      content: String,
      timestamp: { type: Date, default: Date.now }
    }],
}, { 
  collection: "users",
  timestamps: true 
}));

import Dialog from "openai";

const dialog = new Dialog({ apiKey: process.env.DIALOG_KEY });
const RAILWAY_API_KEY = process.env.TRAIN_API_KEY;
const OPEN_SKY_API_KEY = process.env.OPEN_SKY_API_KEY;
const KSRTC_API_KEY = process.env.KSRTC_API_KEY;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;

// Station code mapping
const stationCodes = {
  'KASARAGOD': 'KGQ',
  'MANGALORE CENTRAL': 'MAQ',
  'MANGALORE JN': 'MAQ',
  'MANGALORE': 'MAQ',
  // Add more station codes as needed
};

// Updated flight data fetching function
const getFlightData = async (fromCity, toCity) => {
  try {
    // Convert city names to IATA codes
    const cityToIATA = {
      'DELHI': 'DEL',
      'MUMBAI': 'BOM',
      'BANGALORE': 'BLR',
      'CHENNAI': 'MAA',
      'KOLKATA': 'CCU',
      'HYDERABAD': 'HYD',
      'MANGALORE': 'IXE',
      'KOCHI': 'COK',
      'TRIVANDRUM': 'TRV',
      'GOA': 'GOI'
    };

    const fromIATA = cityToIATA[fromCity.toUpperCase()] || fromCity.toUpperCase();
    const toIATA = cityToIATA[toCity.toUpperCase()] || toCity.toUpperCase();

    console.log(`Fetching flights from ${fromIATA} to ${toIATA}`);

    const response = await axios.get(`https://api.aviationstack.com/v1/flights`, {
      params: {
        access_key: process.env.AVIATIONSTACK_API_KEY,
        dep_iata: fromIATA,
        arr_iata: toIATA,
        flight_status: 'active'
      }
    });

    if (response.data && response.data.data) {
      const flights = response.data.data;
      if (flights.length === 0) {
        return `No active flights found from ${fromCity} to ${toCity}. Please check the city names or try a different route.`;
      }

      const flightInfo = flights.map(flight => {
        // Convert UTC times to IST (UTC+5:30)
        const departureTime = new Date(flight.departure.scheduled);
        const arrivalTime = new Date(flight.arrival.scheduled);
        
        // Format times in 12-hour format with IST
        const formatTime = (date) => {
          const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
          return istDate.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
          });
        };

        return `
Flight: ${flight.flight.number}
Airline: ${flight.airline.name}
Departure: ${flight.departure.airport} at ${formatTime(departureTime)} IST
Arrival: ${flight.arrival.airport} at ${formatTime(arrivalTime)} IST
Status: ${flight.flight_status}
        `.trim();
      }).join('\n\n');

      return `Here are the available flights from ${fromCity} to ${toCity}:\n${flightInfo}`;
    } else if (response.data.error) {
      console.error("API Error:", response.data.error);
      return `Error fetching flight data: ${response.data.error.message}`;
    } else {
      return "Unable to fetch flight information at the moment. Please try again later.";
    }
  } catch (error) {
    console.error("❌ Flight API Error:", error.message);
    if (error.response) {
      console.error("API Response:", error.response.data);
      return `Error: ${error.response.data.error?.message || 'Failed to fetch flight data'}`;
    }
    return "Sorry, I couldn't fetch the flight information. Please try again later.";
  }
};

// Updated train data fetching function
const getTrainData = async (fromStation, toStation) => {
  try {
    // Convert station names to codes
    const fromCode = stationCodes[fromStation] || fromStation;
    const toCode = stationCodes[toStation] || fromStation;
    
    console.log(`Fetching trains from ${fromCode} to ${toCode}`);
    
    // First try to get real-time data
    try {
      const routeResponse = await axios.get(`http://indianrailapi.com/api/v2/SearchStation/apikey/${RAILWAY_API_KEY}/SearchText/${fromCode}/`, {
        timeout: 5000 // 5 second timeout
      });
      
      if (routeResponse.data && routeResponse.data.Stations) {
        const trains = routeResponse.data.Stations.map(station => {
          // Format time in 12-hour format
          const formatTime = (timeStr) => {
            try {
              const [hours, minutes] = timeStr.split(':');
              const date = new Date();
              date.setHours(parseInt(hours), parseInt(minutes), 0);
              return date.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
              });
            } catch (error) {
              return timeStr;
            }
          };

          return {
            TrainName: station.StationName,
            TrainNumber: station.TrainNumber,
            DepartureTime: formatTime(station.Schedule.DepartureTime),
            ArrivalTime: formatTime(station.Schedule.ArrivalTime),
            Duration: station.Schedule.Duration,
            RunsOn: station.Schedule.Days
          };
        });

        if (trains.length === 0) {
          return `No trains found between ${fromStation} and ${toStation} for today. Please check the station names or try a different date.`;
        }

        const trainInfo = trains.map(train => {
          return `
Train: ${train.TrainName} (${train.TrainNumber})
Departure: ${train.DepartureTime} IST from ${fromStation}
Arrival: ${train.ArrivalTime} IST at ${toStation}
Duration: ${train.Duration}
Days: ${train.RunsOn}
          `.trim();
        }).join('\n\n');

        return `Here are the available trains from ${fromStation} to ${toStation}:\n${trainInfo}`;
      }
    } catch (apiError) {
      console.error("API Error:", apiError.message);
      // Don't immediately fall back to static data
    }

    // If we're here, either the API call failed or returned no data
    // For Kasaragod to Mangalore route, provide static data
    if (fromCode === 'KGQ' && toCode === 'MAQ') {
      const staticTrains = [
        {
          TrainName: "Malabar Express",
          TrainNumber: "16629",
          DepartureTime: "06:45",
          ArrivalTime: "08:15",
          Duration: "1hr 30min",
          RunsOn: "Daily"
        },
        {
          TrainName: "Maveli Express",
          TrainNumber: "16630",
          DepartureTime: "15:30",
          ArrivalTime: "17:00",
          Duration: "1hr 30min",
          RunsOn: "Daily"
        },
        {
          TrainName: "Parasuram Express",
          TrainNumber: "16649",
          DepartureTime: "19:45",
          ArrivalTime: "21:15",
          Duration: "1hr 30min",
          RunsOn: "Daily except Sunday"
        }
      ];

      const trainInfo = staticTrains.map(train => {
        return `
Train: ${train.TrainName} (${train.TrainNumber})
Departure: ${train.DepartureTime} IST from ${fromStation}
Arrival: ${train.ArrivalTime} IST at ${toStation}
Duration: ${train.Duration}
Days: ${train.RunsOn}
        `.trim();
      }).join('\n\n');

      return `Here are the available trains from ${fromStation} to ${toStation}:\n${trainInfo}\n\nNote: This is static schedule information. Please verify timings from the official IRCTC website or station.`;
    }

    // For other routes, provide a helpful message
    return `I couldn't fetch real-time train information for ${fromStation} to ${toStation}. Please check the official IRCTC website (https://www.irctc.co.in) or use the NTES app for accurate schedules.`;
    
  } catch (error) {
    console.error("❌ Train API Error:", error.message);
    return `Sorry, I couldn't fetch the train information for ${fromStation} to ${toStation}. Please check the official IRCTC website (https://www.irctc.co.in) or use the NTES app.`;
  }
};

// Fetch bus data (example)
const getBusData = async () => {
  try {
    const { data } = await axios.get("https://ksrtc-api-endpoint/buses");
    if (data && data.buses) {
      return data.buses.slice(0, 3).map(bus => `Bus ${bus.busNumber} is at ${bus.location}`).join(", ");
    } else {
      return "Bus data not available.";
    }
  } catch (error) {
    console.error("❌ Bus API Error:", error.message);
    return "Bus data not available.";
  }
};

// Fetch weather data (example)
const getWeatherData = async (city) => {
  try {
    if (!city || city.trim() === '') {
      return "Please provide a valid city name to check the weather.";
    }

    // Clean up the city name
    const cleanCity = city.trim();
    console.log(`Fetching weather for: ${cleanCity}`);
    
    // Try to fetch weather data
    const response = await axios.get(`https://api.openweathermap.org/data/2.5/weather`, {
      params: {
        q: cleanCity,
        appid: OPENWEATHER_API_KEY,
        units: 'metric'
      }
    });

    if (response.data) {
      const weather = response.data;
      const temp = Math.round(weather.main.temp);
      const feelsLike = Math.round(weather.main.feels_like);
      const description = weather.weather[0].description;
      
      // Determine if the weather is suitable for cold weather lovers
      let recommendation = '';
      if (temp <= 15) {
        recommendation = `\n\nThis is perfect weather for someone who likes cold temperatures! The current temperature of ${temp}°C is quite cool and comfortable.`;
      } else if (temp <= 20) {
        recommendation = `\n\nThis is moderate weather. While not very cold, the temperature of ${temp}°C is still relatively cool.`;
      } else if (temp <= 25) {
        recommendation = `\n\nIt's getting a bit warm at ${temp}°C. This might not be ideal for someone who prefers cold weather.`;
      } else {
        recommendation = `\n\nIt's quite hot at ${temp}°C right now. This weather is not suitable for someone who likes cold temperatures.`;
      }

      return `Current weather in ${weather.name}, ${weather.sys.country}:
Temperature: ${temp}°C
Feels like: ${feelsLike}°C
Humidity: ${weather.main.humidity}%
Conditions: ${description}
Wind Speed: ${weather.wind.speed} m/s
Pressure: ${weather.main.pressure} hPa${recommendation}`;
    }
    return "Unable to fetch weather data. Please try again later.";
  } catch (error) {
    console.error("❌ Weather API Error:", error.message);
    if (error.response) {
      if (error.response.status === 404) {
        // For Indian cities that might not be recognized, try with "India" appended
        if (!city.toLowerCase().includes('india')) {
          try {
            console.log(`Trying with country code for: ${city}`);
            const response = await axios.get(`https://api.openweathermap.org/data/2.5/weather`, {
              params: {
                q: `${city},IN`,
                appid: OPENWEATHER_API_KEY,
                units: 'metric'
              }
            });
            
            if (response.data) {
              const weather = response.data;
              const temp = Math.round(weather.main.temp);
              const feelsLike = Math.round(weather.main.feels_like);
              const description = weather.weather[0].description;
              
              // Determine if the weather is suitable for cold weather lovers
              let recommendation = '';
              if (temp <= 15) {
                recommendation = `\n\nThis is perfect weather for someone who likes cold temperatures! The current temperature of ${temp}°C is quite cool and comfortable.`;
              } else if (temp <= 20) {
                recommendation = `\n\nThis is moderate weather. While not very cold, the temperature of ${temp}°C is still relatively cool.`;
              } else if (temp <= 25) {
                recommendation = `\n\nIt's getting a bit warm at ${temp}°C. This might not be ideal for someone who prefers cold weather.`;
              } else {
                recommendation = `\n\nIt's quite hot at ${temp}°C right now. This weather is not suitable for someone who likes cold temperatures.`;
              }

              return `Current weather in ${weather.name}, ${weather.sys.country}:
Temperature: ${temp}°C
Feels like: ${feelsLike}°C
Humidity: ${weather.main.humidity}%
Conditions: ${description}
Wind Speed: ${weather.wind.speed} m/s
Pressure: ${weather.main.pressure} hPa${recommendation}`;
            }
          } catch (retryError) {
            console.error("❌ Retry Weather API Error:", retryError.message);
          }
        }
        
        // If we still couldn't find the city, provide a helpful message
        return `I couldn't find weather data for "${city}". This might be because:
1. The city name might be misspelled
2. The city might be too small or not recognized by the weather service
3. The city might need to be specified with its state or country

Try using a nearby major city or adding the state name (e.g., "Wayanad, Kerala").`;
      } else if (error.response.status === 401) {
        return "Weather service is currently unavailable. Please try again later.";
      } else if (error.response.status === 400) {
        return "Please provide a valid city name to check the weather.";
      }
      return `Error fetching weather data: ${error.response.data.message || 'Unknown error'}`;
    }
    return "Sorry, I'm having trouble fetching the weather data at the moment. Please try again later.";
  }
};

// Function to get weather preference recommendations
const getWeatherPreferenceRecommendations = async (location) => {
  try {
    // Get current weather for the location
    const weatherResponse = await getWeatherData(location);
    
    // Extract temperature from the weather response
    const tempMatch = weatherResponse.match(/Temperature: (\d+)°C/);
    if (!tempMatch) {
      return "I couldn't determine the temperature for your location.";
    }
    
    const currentTemp = parseInt(tempMatch[1]);
    
    // Provide recommendations based on cold weather preference
    if (currentTemp <= 15) {
      return `${weatherResponse}\n\nPerfect! The current temperature in ${location} is ideal for someone who likes cold weather. You'll enjoy the cool temperatures and comfortable conditions.`;
    } else if (currentTemp <= 20) {
      return `${weatherResponse}\n\nThe temperature in ${location} is moderate. While not very cold, it's still relatively cool and might be acceptable for someone who likes cold weather.`;
    } else {
      // If it's too warm, suggest nearby cold weather destinations
      return `${weatherResponse}\n\nIt's quite warm in ${location} right now, which might not be ideal for someone who likes cold weather. Here are some nearby cold weather destinations you might enjoy:\n\n` +
             `1. Manali (Himalayan region) - Known for its cool climate and snow-capped mountains\n` +
             `2. Gulmarg (Kashmir) - Famous for its cold winters and skiing opportunities\n` +
             `3. Auli (Uttarakhand) - A ski destination with cold temperatures\n` +
             `4. Munsiyari (Uttarakhand) - Offers stunning views and cold weather\n` +
             `5. Spiti Valley (Himachal Pradesh) - Known for its cold desert climate`;
    }
  } catch (error) {
    console.error("Error getting weather preference recommendations:", error);
    return "I encountered an error while checking the weather for your location.";
  }
};

// Fetch location based on coordinates
const reverseGeocode = async (lat, lon) => {
  try {
    const { data } = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
    return data.display_name || "Unknown location";
  } catch (error) {
    return "Unknown location";
  }
};

// Fetch OpenAI response for general queries
const getOpenAIResponse = async (chatContext) => {
  try {
    const response = await dialog.chat.completions.create({
      model: "gpt-4o-mini",
      messages: chatContext,
      max_tokens: 150,
    });
    return response.choices?.[0]?.message?.content.trim() || "I'm unable to process your request right now.";
  } catch (error) {
    console.warn("❌ Dialogflow Error:", error.message);
    return "I'm currently unavailable.";
  }
};

// Add this function after the other utility functions
const getCurrentDate = () => {
  const now = new Date();
  const options = { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  };
  return now.toLocaleDateString('en-US', options);
};

// Update the chat route to handle date queries
app.post("/chat", async (req, res) => {
  const { message, userId } = req.body;
  if (!message || !userId) {
    console.error("❌ Invalid request: Missing message or userId");
    return res.status(400).json({ response: "Invalid request" });
  }

  try {
    console.log(`📝 Processing chat request for user: ${userId}`);
    
    // Find or create user with better error handling
    let user = await User.findOne({ userId });
    if (!user) {
      console.log(`👤 Creating new user: ${userId}`);
      user = new User({ userId, chatHistory: [] });
    }

    // Add user message to chat history
    user.chatHistory.push({ 
      role: "user", 
      content: message,
      timestamp: new Date()
    });

    let botResponse = "";
    
    // Handle date queries
    if (message.match(/what'?s?\s+(?:today'?s?|the)\s+date/i) || 
        message.match(/what\s+date\s+is\s+it/i) || 
        message.match(/current\s+date/i)) {
      botResponse = `Today is ${getCurrentDate()}`;
    }
    // Handle existing flight queries
    else if (message.match(/flight(s)? from (\w+) to (\w+)/i)) {
      const [_, __, fromCity, toCity] = message.match(/flight(s)? from (\w+) to (\w+)/i);
      botResponse = await getFlightData(fromCity, toCity);
    }
    // Check for train queries with route
    else if (message.match(/train(s)?\s+from\s+([a-zA-Z\s]+)\s+to\s+([a-zA-Z\s]+)/i)) {
      const matches = message.match(/train(s)?\s+from\s+([a-zA-Z\s]+)\s+to\s+([a-zA-Z\s]+)/i);
      const fromStation = matches[2].trim().toUpperCase();
      const toStation = matches[3].trim().toUpperCase();
      botResponse = await getTrainData(fromStation, toStation);
    }
    // Check for specific train number
    else if (message.match(/train\s\d+/i)) {
      const trainNumber = message.match(/train\s(\d+)/i)[1];
      botResponse = await getTrainData(trainNumber);
    }
    // Bus query
    else if (message.match(/kerala\sbus/i)) {
      botResponse = await getBusData() || "Bus data not available.";
    }
    // Weather preference query
    else if (message.match(/I\s+like\s+cold\s+weather\s+and\s+I\s+am\s+(?:in|at)\s+([a-zA-Z\s]+)/i)) {
      const location = message.match(/I\s+like\s+cold\s+weather\s+and\s+I\s+am\s+(?:in|at)\s+([a-zA-Z\s]+)/i)[1].trim();
      botResponse = await getWeatherPreferenceRecommendations(location);
    }
    // Is it raining query
    else if (message.match(/is\s+it\s+raining\s+(?:now|currently)?\s+(?:in|at)\s+([a-zA-Z\s]+)/i)) {
      const city = message.match(/is\s+it\s+raining\s+(?:now|currently)?\s+(?:in|at)\s+([a-zA-Z\s]+)/i)[1].trim();
      console.log(`Checking if it's raining in: ${city}`);
      
      try {
        const weatherData = await getWeatherData(city);
        
        // Check if the response contains an error message
        if (weatherData.includes("couldn't find weather data") || 
            weatherData.includes("Unable to fetch weather data") ||
            weatherData.includes("Error fetching weather data")) {
          botResponse = weatherData;
        } else {
          // Extract weather description from the response
          const descriptionMatch = weatherData.match(/Conditions: ([^\n]+)/);
          if (descriptionMatch) {
            const description = descriptionMatch[1].toLowerCase();
            if (description.includes('rain') || description.includes('drizzle') || description.includes('shower')) {
              botResponse = `Yes, it is currently raining in ${city}. ${weatherData}`;
            } else {
              botResponse = `No, it is not raining in ${city} right now. ${weatherData}`;
            }
          } else {
            botResponse = weatherData;
          }
        }
      } catch (error) {
        console.error("Error checking if it's raining:", error);
        botResponse = "I encountered an error while checking the weather. Please try again later.";
      }
    }
    // Weather query - expanded to catch more variations
    else if (message.match(/weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i) || 
             message.match(/what'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i) ||
             message.match(/how'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i) ||
             message.match(/is\s+it\s+(?:called|cold|hot|warm)\s+(?:in|at)\s+([a-zA-Z\s]+)/i)) {
      
      // Extract city name from the message
      let city;
      if (message.match(/weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)) {
        city = message.match(/weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)[1].trim();
      } else if (message.match(/what'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)) {
        city = message.match(/what'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)[1].trim();
      } else if (message.match(/how'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)) {
        city = message.match(/how'?s?\s+(?:the\s+)?weather\s+(?:in|at|of)\s+([a-zA-Z\s]+)/i)[1].trim();
      } else if (message.match(/is\s+it\s+(?:called|cold|hot|warm)\s+(?:in|at)\s+([a-zA-Z\s]+)/i)) {
        city = message.match(/is\s+it\s+(?:called|cold|hot|warm)\s+(?:in|at)\s+([a-zA-Z\s]+)/i)[1].trim();
      }
      
      console.log(`Fetching weather for city: ${city}`);
      botResponse = await getWeatherData(city) || "Weather data not found.";
    }
    // Packing query
    else if (message.match(/what\s+(?:should\s+I\s+)?pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i) ||
             message.match(/what\s+to\s+pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i) ||
             message.match(/packing\s+list\s+(?:for|to)\s+([a-zA-Z\s]+)/i)) {
      
      // Extract destination from the message
      let destination;
      if (message.match(/what\s+(?:should\s+I\s+)?pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i)) {
        destination = message.match(/what\s+(?:should\s+I\s+)?pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i)[1].trim();
      } else if (message.match(/what\s+to\s+pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i)) {
        destination = message.match(/what\s+to\s+pack\s+(?:when\s+I\s+go\s+to|for)\s+([a-zA-Z\s]+)/i)[1].trim();
      } else if (message.match(/packing\s+list\s+(?:for|to)\s+([a-zA-Z\s]+)/i)) {
        destination = message.match(/packing\s+list\s+(?:for|to)\s+([a-zA-Z\s]+)/i)[1].trim();
      }
      
      console.log(`Getting packing recommendations for: ${destination}`);
      botResponse = await getPackingRecommendations(destination);
    }
    // General query handled by OpenAI
    else {
      botResponse = await getOpenAIResponse(user.chatHistory);
    }

    // Add bot response to chat history
    user.chatHistory.push({ 
      role: "assistant", 
      content: botResponse,
      timestamp: new Date()
    });

    // Save user with better error handling
    try {
      await user.save();
      console.log(`✅ Chat history saved for user: ${userId}`);
    } catch (saveError) {
      console.error("❌ Error saving chat history:", saveError);
      // Continue even if save fails
    }

    res.json({ response: botResponse });
  } catch (error) {
    console.error("❌ Chat Error:", error);
    res.status(500).json({ response: "Error processing request." });
  }
});

// Get chat history route
app.get("/chat-history/:userId", async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId });
    if (!user) {
      console.log(`❌ No chat history found for user: ${req.params.userId}`);
      return res.json([]);
    }
    console.log(`✅ Retrieved chat history for user: ${req.params.userId}`);
    res.json(user.chatHistory);
  } catch (error) {
    console.error("❌ Error fetching chat history:", error);
    res.status(500).json({ error: "Error fetching chat history" });
  }
});

// Add packing recommendations mapping
const packingRecommendations = {
  cold: {
    essential: [
      'Warm winter jacket',
      'Thermal underwear',
      'Woolen sweaters',
      'Gloves and mittens',
      'Winter boots',
      'Scarf and beanie',
      'Thick socks'
    ],
    optional: [
      'Hand warmers',
      'Winter sports gear',
      'Moisturizer',
      'Lip balm'
    ]
  },
  hot: {
    essential: [
      'Light cotton clothes',
      'Sun hat',
      'Sunscreen (SPF 50+)',
      'Sunglasses',
      'Lightweight shoes',
      'Water bottle',
      'Umbrella'
    ],
    optional: [
      'Beach gear',
      'Cooling towel',
      'Portable fan',
      'Insect repellent'
    ]
  },
  humid: {
    essential: [
      'Breathable fabrics',
      'Umbrella',
      'Waterproof shoes',
      'Quick-dry clothes',
      'Deodorant',
      'Water bottle',
      'Light rain jacket'
    ],
    optional: [
      'Portable fan',
      'Mosquito repellent',
      'Anti-chafing products',
      'Extra pairs of socks'
    ]
  },
  rainy: {
    essential: [
      'Waterproof jacket',
      'Umbrella',
      'Waterproof shoes/boots',
      'Quick-dry clothes',
      'Waterproof bag/backpack',
      'Extra pairs of socks',
      'Rain poncho'
    ],
    optional: [
      'Waterproof phone case',
      'Dry bags',
      'Waterproof camera case',
      'Extra plastic bags'
    ]
  }
};

// Add function to get packing recommendations
const getPackingRecommendations = async (destination) => {
  try {
    // Get weather data for the destination
    const weatherData = await getWeatherData(destination);
    
    // Extract weather description from the response
    const weatherMatch = weatherData.match(/Conditions: ([^\n]+)/);
    if (!weatherMatch) {
      return "I couldn't determine the weather conditions for your destination. Please try again.";
    }
    
    const weatherDescription = weatherMatch[1].toLowerCase();
    console.log('Weather description:', weatherDescription);
    
    // Determine weather type based on description
    let weatherType;
    if (weatherDescription.includes('snow') || weatherDescription.includes('freezing') || 
        weatherDescription.includes('frost') || weatherDescription.includes('blizzard')) {
      weatherType = 'cold';
    } else if (weatherDescription.includes('rain') || weatherDescription.includes('drizzle') || 
               weatherDescription.includes('shower') || weatherDescription.includes('storm')) {
      weatherType = 'rainy';
    } else if (weatherDescription.includes('humid') || weatherDescription.includes('muggy') || 
               weatherDescription.includes('damp') || weatherDescription.includes('moist')) {
      weatherType = 'humid';
    } else if (weatherDescription.includes('sunny') || weatherDescription.includes('clear') || 
               weatherDescription.includes('warm') || weatherDescription.includes('hot')) {
      weatherType = 'hot';
    } else {
      // Default to hot weather if we can't determine the type
      weatherType = 'hot';
      console.log('Defaulting to hot weather type');
    }

    console.log('Determined weather type:', weatherType);
    const recommendations = packingRecommendations[weatherType];
    
    // Format the response
    let responseText = `Based on the weather in ${destination} (${weatherDescription}), here's what you should pack:\n\n`;
    responseText += `Essential Items:\n`;
    recommendations.essential.forEach((item, index) => {
      responseText += `${index + 1}. ${item}\n`;
    });
    
    responseText += `\nOptional Items:\n`;
    recommendations.optional.forEach((item, index) => {
      responseText += `${index + 1}. ${item}\n`;
    });
    
    // Extract only the relevant weather information
    const weatherInfo = weatherData.split('\n\n')[0]; // Get only the first part with weather data
    responseText += `\nCurrent weather in ${destination}:\n${weatherInfo}`;
    
    return responseText;
  } catch (error) {
    console.error("Error getting packing recommendations:", error);
    return "I'm having trouble getting packing recommendations at the moment. Please try again later.";
  }
};

const PORT = 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port http://localhost:${PORT}`));


















// 2/4/2025

// import express from "express";
// import mongoose from "mongoose";
// import bodyParser from "body-parser";
// import cors from "cors";
// import dotenv from "dotenv";
// import path from "path";
// import OpenAI from "openai";
// import axios from "axios";
// import * as cheerio from "cheerio";

// dotenv.config();

// const app = express();
// app.use(cors());
// app.use(bodyParser.json());
// const __dirname = path.resolve();
// app.use(express.static(path.join(__dirname, "public")));

// mongoose.connect("mongodb://127.0.0.1:27017/chatbotDB2", {
//   useNewUrlParser: true,
//   useUnifiedTopology: true
// })
// .then(() => console.log("✅ MongoDB Connected"))
// .catch(err => console.error("❌ MongoDB Connection Error:", err));

// const User = mongoose.model("users", new mongoose.Schema({
//     userId: { type: String, required: true, unique: true },
//     chatHistory: [{ role: String, content: String }],
// }, { collection: "users" }));

// const openai = new OpenAI({ apiKey: process.env.DIALOG_KEY });
// const RAILWAY_API_KEY = process.env.TRAIN_API_KEY;
// const OPEN_SKY_API_KEY = process.env.OPEN_SKY_API_KEY;
// const KSRTC_API_KEY = process.env.KSRTC_API_KEY;
// const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;

// // Get the current date
// const getCurrentDate = () => {
//   const now = new Date();
//   return now.toLocaleDateString('en-US', { 
//     weekday: 'long', 
//     year: 'numeric', 
//     month: 'long', 
//     day: 'numeric' 
//   });
// };

// // Station code mapping
// const stationCodes = {
//   'KASARAGOD': 'KGQ',
//   'MANGALORE CENTRAL': 'MAQ',
//   'MANGALORE JN': 'MAQ',
//   'MANGALORE': 'MAQ',
//   // Add more station codes as needed
// };

// // Fetch OpenAI response for general queries
// const getOpenAIResponse = async (chatContext) => {
//   try {
//     const response = await openai.chat.completions.create({
//       model: "gpt-4o",
//       messages: chatContext,
//       max_tokens: 150,
//     });
//     return response.choices?.[0]?.message?.content.trim() || "I'm unable to process your request right now.";
//   } catch (error) {
//     console.warn("❌ OpenAI Error:", error.message);
//     return "I'm currently unavailable.";
//   }
// };

// // Handle chat requests
// app.post("/chat", async (req, res) => {
//   const { message, userId } = req.body;
//   if (!message || !userId) return res.status(400).json({ response: "Invalid request" });

//   try {
//     let user = await User.findOne({ userId }) || new User({ userId, chatHistory: [] });
//     let chatContext = [...user.chatHistory, { role: "user", content: message }];
    
//     let botResponse = "";

//     // Handle date queries
//     if (message.match(/what'?s?\s+(?:today'?s?|the)\s+date/i) || 
//         message.match(/what\s+date\s+is\s+it/i) || 
//         message.match(/current\s+date/i)) {
//       botResponse = `Today is ${getCurrentDate()}`;
//     } 
//     // General query handled by OpenAI
//     else {
//       botResponse = await getOpenAIResponse(chatContext);
//     }

//     user.chatHistory.push({ role: "assistant", content: botResponse });
//     await user.save();
//     res.json({ response: botResponse });
//   } catch (error) {
//     console.error("❌ Chat Error:", error);
//     res.status(500).json({ response: "Error processing request." });
//   }
// });

// // Get chat history route
// app.get("/chat-history/:userId", async (req, res) => {
//   const user = await User.findOne({ userId: req.params.userId });
//   res.json(user ? user.chatHistory : []);
// });

// const PORT = 3000;
// app.listen(PORT, () => console.log(`🚀 Server running on port http://localhost:${PORT}`));













