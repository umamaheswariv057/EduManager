
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const morgan = require("morgan");
const winston = require("winston");

dotenv.config();

const app = express();


// BASIC MIDDLEWARE


app.use(cors());
app.use(express.json());
app.use(express.static("public"));


// WINSTON LOGGER

const logger = winston.createLogger({
    level: "info",

    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),

    transports: [
        new winston.transports.File({
            filename: "error.log",
            level: "error"
        }),

        new winston.transports.File({
            filename: "combined.log"
        }),

        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        })
    ]
});


// MORGAN LOGGER


app.use(
    morgan(":method :url :status :response-time ms - :res[content-length]")
);


// API LOGGER MIDDLEWARE


const apilogger = (req, res, next) => {

    const start = Date.now();

    res.on("finish", () => {

        const duration = Date.now() - start;

        logger.info({
            method: req.method,
            path: req.path,
            status: res.statusCode,
            duration: `${duration}ms`,
            params: req.params,
            query: req.query
        });

    });

    next();
};

app.use(apilogger);


// DATABASE CONNECTION


mongoose
    .connect(
        process.env.MONGODB_URL ||
        "mongodb://127.0.0.1:27017/student-management"
    )
    .then(() => {
        console.log("Connected to MongoDB");
    })
    .catch((err) => {
        logger.error("MongoDB connection error:", err.message);
        console.error("MongoDB connection error:", err);
    });


// STUDENT SCHEMA


const studentSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    course: {
        type: String,
        required: true
    },

    enrollmentDate: {
        type: Date,
        required: true
    },

    status: {
        type: String,
        enum: ["active", "inactive"],
        default: "active"
    }

}, {
    timestamps: true
});

const Student = mongoose.model("Student", studentSchema);


// COURSE SCHEMA


const courseSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        unique: true
    },

    description: {
        type: String,
        required: true
    },

    duration: {
        type: Number,
        required: true
    },

    status: {
        type: String,
        enum: ["active", "inactive"],
        default: "active"
    }

}, {
    timestamps: true
});

const Course = mongoose.model("Course", courseSchema);


// HELPER FUNCTION - FORMAT UPTIME


function formatUptime(seconds) {

    const days = Math.floor(seconds / 86400);

    const hours = Math.floor((seconds % 86400) / 3600);

    const minutes = Math.floor((seconds % 3600) / 60);

    const remainingSeconds = Math.floor(seconds % 60);

    return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
}


// HELPER FUNCTION - DASHBOARD STATS

async function getDashboardStats() {

    const totalStudents = await Student.countDocuments();

    const activeStudents = await Student.countDocuments({
        status: "active"
    });

    const inactiveStudents = await Student.countDocuments({
        status: "inactive"
    });

    const totalCourses = await Course.countDocuments();

    const activeCourses = await Course.countDocuments({
        status: "active"
    });

    return {
        totalStudents,
        activeStudents,
        inactiveStudents,
        totalCourses,
        activeCourses
    };
}


// STUDENT ROUTES

// GET - ALL STUDENTS

app.get("/api/students", async (req, res) => {

    try {

        const students = await Student.find().sort({
            name: 1
        });

        res.status(200).json(students);

    } catch (error) {

        logger.error(error.message);

        res.status(500).json({
            message: error.message
        });
    }
});

// GET - SINGLE STUDENT BY ID

app.get("/api/students/:id", async (req, res) => {

    try {

        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({
                message: "Student not found"
            });
        }

        res.status(200).json({
            message: "Student retrieved successfully",
            student
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: "Invalid student ID or request error"
        });
    }
});

// POST - ADD STUDENT

app.post("/api/students", async (req, res) => {

    try {

        const {
            name,
            email,
            course,
            enrollmentDate,
            status
        } = req.body;

        const student = new Student({
            name,
            email,
            course,
            enrollmentDate,
            status
        });

        const savedStudent = await student.save();

        logger.info("Student added successfully");

        res.status(201).json({
            message: "Student added successfully",
            student: savedStudent
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: error.message
        });
    }
});

// PUT - UPDATE STUDENT

app.put("/api/students/:id", async (req, res) => {

    try {

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedStudent) {
            return res.status(404).json({
                message: "Student not found"
            });
        }

        logger.info("Student updated successfully");

        res.status(200).json({
            message: "Student updated successfully",
            student: updatedStudent
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: error.message
        });
    }
});

// DELETE - STUDENT

app.delete("/api/students/:id", async (req, res) => {

    try {

        const deletedStudent = await Student.findByIdAndDelete(
            req.params.id
        );

        if (!deletedStudent) {
            return res.status(404).json({
                message: "Student not found"
            });
        }

        logger.info("Student deleted successfully");

        res.status(200).json({
            message: "Student deleted successfully",
            student: deletedStudent
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: error.message
        });
    }
});


// COURSE ROUTES


// GET - ALL COURSES

app.get("/api/courses", async (req, res) => {

    try {

        const courses = await Course.find().sort({
            name: 1
        });

        logger.info(`${courses.length} courses retrieved successfully`);

        res.status(200).json(courses);

    } catch (error) {

        logger.error(error.message);

        res.status(500).json({
            message: error.message
        });
    }
});

// POST - ADD COURSE

app.post("/api/courses", async (req, res) => {

    try {

        const {
            name,
            description,
            duration,
            status
        } = req.body;

        const course = new Course({
            name,
            description,
            duration,
            status
        });

        const savedCourse = await course.save();

        logger.info("Course added successfully");

        res.status(201).json({
            message: "Course added successfully",
            course: savedCourse
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: error.message
        });
    }
});

// PUT - UPDATE COURSE

app.put("/api/courses/:id", async (req, res) => {

    try {

        const updatedCourse = await Course.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedCourse) {
            return res.status(404).json({
                message: "Course not found"
            });
        }

        logger.info("Course updated successfully");

        res.status(200).json({
            message: "Course updated successfully",
            course: updatedCourse
        });

    } catch (error) {

        logger.error(error.message);

        res.status(400).json({
            message: error.message
        });
    }
});


// DASHBOARD STATISTICS
app.get("/api/dashboard/stats", async (req, res) => {

    try {

        const stats = await getDashboardStats();

        logger.info("Dashboard statistics retrieved successfully");

        res.status(200).json({
            message: "Dashboard statistics retrieved successfully",
            stats
        });

    } catch (error) {

        logger.error(error.message);

        res.status(500).json({
            message: error.message
        });
    }
});

// BASIC HEALTH CHECK
app.get("/api/health", (req, res) => {

    res.status(200).json({

        status: "OK",

        message: "Server is running successfully"

    });
});


// DETAILED HEALTH CHECK
app.get("/api/health/detailed", (req, res) => {

    const dbState = mongoose.connection.readyState;

    const dbStatus = {
        0: "Disconnected",
        1: "Connected",
        2: "Connecting",
        3: "Disconnecting"
    };

    const isDatabaseConnected = dbState === 1;

    const health = {

        server: "Running",

        database: dbStatus[dbState] || "Unknown",

        uptime: formatUptime(process.uptime()),

        timestamp: new Date().toISOString()

    };

    res.status(isDatabaseConnected ? 200 : 503).json(health);
});


// ERROR HANDLING MIDDLEWARE
app.use((err, req, res, next) => {

    logger.error({

        message: err.message,

        stack: err.stack,

        method: req.method,

        path: req.path

    });

    res.status(500).json({

        message: "Internal server error"

    });
});


// SERVER PORT
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(`Server is running on port ${PORT}`);

});
