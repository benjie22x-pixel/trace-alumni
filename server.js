const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
const bcrypt = require('bcrypt');

// Railway MySQL connection
const db = mysql.createConnection({
  host: "switchyard.proxy.rlwy.net",
  user: "root",
  password: "vKmNLSQvMcqGYLVRKqBQEfnGoFThCtEe",
  database: "railway",
  port: "51549"
});

db.connect(err => {
  if (err) {
    console.error("Database connection failed:", err);
  } else {
    console.log("Connected to Railway MySQL");
  }
});

// API to register alumni
app.post("/register", async (req, res) => {
    try {
        const data = req.body;

        // Hash the password
        const hashedPassword = await bcrypt.hash(data.password, 10);

        const sql = `
            INSERT INTO alumni 
            (fullName, email, contactNumber, password, yearGraduated, strand, status, jobTitle, companyName, university, course, skills)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        db.query(sql, [
            data.fullName,
            data.email,
            data.contactNumber, // <-- added this
            hashedPassword,     // save hashed password
            data.yearGraduated,
            data.strand,
            data.status,
            data.jobTitle,
            data.companyName,
            data.university,
            data.course,
            data.skills
        ], (err, result) => {
            if (err) return res.status(500).json(err);
            res.json({ message: "User registered" });
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error" });
    }
});

app.post("/login", (req, res) => {
    const { email, password } = req.body;

    const sql = `SELECT * FROM alumni WHERE email = ?`;
    db.query(sql, [email], async (err, results) => {
        if (err) return res.status(500).json({ success: false, message: "Database error" });

        if (results.length === 0) {
            return res.json({ success: false, message: "Email not found" });
        }

        const user = results[0];

        // If using bcrypt hashed passwords
        const match = await bcrypt.compare(password, user.password);

        if (!match) return res.json({ success: false, message: "Incorrect password" });

        // Remove password before sending response
        delete user.password;

        res.json({ success: true, user });
    });
});

app.get("/alumni", (req, res) => {
  db.query("SELECT * FROM alumni", (err, results) => {
    if (err) return res.status(500).json(err);
    res.json(results);
  });
});

// Update alumni status/profile

// ----------------------------
// TIMELINE ENDPOINTS
// ----------------------------

// Add timeline entry
app.post("/timeline", (req, res) => {
  const { userId, title, description, date } = req.body;

  const insertSql = `
    INSERT INTO timeline (userId, title, description, date)
    VALUES (?, ?, ?, ?)
  `;

  db.query(insertSql, [userId, title, description, date], (err, result) => {
    if (err) {
      // Handle duplicate entry error
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: "Timeline entry already exists for today" });
      }
      return res.status(500).json(err);
    }
    res.json({ message: "Timeline entry added", id: result.insertId });
  });
});

// ----------------------------
// SKILLS ENDPOINTS
// ----------------------------

// Get skills for a user
app.get("/skills/:userId", (req, res) => {
  const { userId } = req.params;

  // Ensure userId is a number
  if (isNaN(userId)) {
    return res.status(400).json({ error: "Invalid user ID" });
  }

  const sql = "SELECT skills FROM alumni WHERE id = ?";
  db.query(sql, [userId], (err, results) => {
    if (err) {
      console.error("Database error fetching skills:", err);
      return res.status(500).json({ error: "Database error" });
    }

    // If user not found, return empty array
    if (!results[0]) return res.json([]);

    // Split skills string into array, trimming whitespace
    const skills = results[0].skills
      ? results[0].skills.split(',').map(s => s.trim())
      : [];

    res.json(skills);
  });
});

app.get("/alumni/:id", (req, res) => {
    const { id } = req.params;

    const sql = "SELECT * FROM alumni WHERE id = ?";
    db.query(sql, [id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        if (!results[0]) return res.status(404).json({ error: "User not found" });

        res.json(results[0]); // return the full user object
    });
});
// ----------------------------
// START SERVER
// ----------------------------
// Get all alumni
app.get("/alumni", (req, res) => {
    const sql = "SELECT * FROM alumni ORDER BY yearGraduated DESC, fullName ASC";
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Get alumni by ID
app.get("/alumni/:id", (req, res) => {
    const { id } = req.params;
    const sql = "SELECT * FROM alumni WHERE id = ?";
    db.query(sql, [id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!results[0]) return res.status(404).json({ error: "Alumni not found" });
        res.json(results[0]);
    });
});

// Create new alumni
app.post("/alumni", (req, res) => {
    const { fullName, email, yearGraduated, strand, status, courseJob, companySchool, location, skills, profileImage } = req.body;
    const sql = `
        INSERT INTO alumni (fullName, email, yearGraduated, strand, status, courseJob, companySchool, location, skills, profileImage)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    db.query(sql, [fullName, email, yearGraduated, strand, status, courseJob, companySchool, location, skills, profileImage], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });

        // Return newly created alumni
        db.query("SELECT * FROM alumni WHERE id = ?", [result.insertId], (err2, results) => {
            if (err2) return res.status(500).json({ error: err2.message });
            res.json(results[0]);
        });
    });
});

// Update alumni by ID
// Update alumni partially (only fields provided in body)

// Delete alumni by ID
app.delete("/alumni/:id", (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM alumni WHERE id = ?";
    db.query(sql, [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: "Alumni deleted successfully" });
    });
});

// Get all upcoming events
app.get("/events", (req, res) => {
    const sql = "SELECT * FROM events ORDER BY date ASC";
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Register alumni for an event
app.post("/events/:eventId/register", (req, res) => {
    const { eventId } = req.params;
    const { alumniId } = req.body;

    if (!alumniId) return res.status(400).json({ error: "Alumni ID is required" });

    const sql = "INSERT INTO event_registrations (eventId, alumniId) VALUES (?, ?)";
    db.query(sql, [eventId, alumniId], (err) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') 
                return res.status(400).json({ error: "You are already registered for this event" });
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, message: "You are registered for this event!" });
    });
});

// Optional: Get all attendees for an event
app.get("/events/:eventId/attendees", (req, res) => {
    const { eventId } = req.params;
    const sql = `
        SELECT a.id, a.fullName, a.email 
        FROM alumni a
        JOIN event_registrations er ON a.id = er.alumniId
        WHERE er.eventId = ?
    `;
    db.query(sql, [eventId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Add new event
app.post("/events", (req, res) => {
    const { title, description, date, time, location } = req.body;

    // Convert empty time to NULL
    const eventTime = time && time.trim() !== '' ? time : null;
    const eventLocation = location && location.trim() !== '' ? location : 'Online';

    const sql = "INSERT INTO events (title, description, date, time, location) VALUES (?, ?, ?, ?, ?)";
    db.query(sql, [title, description, date, eventTime, location], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: result.insertId });
    });
});


// Update existing event
app.put("/events/:id", (req, res) => {
    const { title, description, date, time, location } = req.body;
    const eventTime = time && time.trim() !== '' ? time : null;

    const sql = "UPDATE events SET title=?, description=?, date=?, time=?, location=? WHERE id=?";
    db.query(sql, [title, description, date, eventTime, location, req.params.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Delete event
app.delete("/events/:id", (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM events WHERE id=?";
    db.query(sql, [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Register for an event
app.post("/event-registrations", (req, res) => {
    const { alumniId, eventId } = req.body;

    const sqlCheck = "SELECT * FROM event_registrations WHERE alumniId=? AND eventId=?";
    db.query(sqlCheck, [alumniId, eventId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length > 0) return res.status(400).json({ error: "Already registered" });

        db.query("INSERT INTO event_registrations (alumniId, eventId) VALUES (?, ?)", [alumniId, eventId], (err2) => {
            if (err2) return res.status(500).json({ error: err2.message });
            res.json({ success: true });
        });
    });
});

// Unregister from an event
app.delete("/event-registrations/:alumniId/:eventId", (req, res) => {
    const { alumniId, eventId } = req.params;
    db.query("DELETE FROM event_registrations WHERE alumniId=? AND eventId=?", [alumniId, eventId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Get all registered events for an alumni
app.get("/event-registrations/:alumniId", (req, res) => {
    const { alumniId } = req.params;
    const sql = "SELECT eventId FROM event_registrations WHERE alumniId=?";
    db.query(sql, [alumniId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.put('/alumni/:id', (req, res) => {
    const { status, courseJob, companySchool, location } = req.body;
    const id = req.params.id;

    // Map frontend fields to DB columns
    const jobTitle = courseJob;
    const companyName = companySchool;

    const sql = `
        UPDATE alumni 
        SET status=?, jobTitle=?, companyName=?, location=? 
        WHERE id=?
    `;

    db.query(sql, [status, jobTitle, companyName, location, id], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: err.message });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        // Fetch the updated user to send back to frontend
        db.query("SELECT * FROM alumni WHERE id=?", [id], (err2, rows) => {
            if (err2) {
                console.error(err2);
                return res.status(500).json({ error: err2.message });
            }

            res.json(rows[0]);
        });
    });
});

// Get all timeline entries for a user
app.get("/timeline/:userId", (req, res) => {
    const { userId } = req.params;

    // Optional: validate userId
    if (isNaN(userId)) return res.status(400).json({ error: "Invalid user ID" });

    const sql = "SELECT * FROM timeline WHERE userId = ? ORDER BY date DESC";
    db.query(sql, [userId], (err, results) => {
        if (err) {
            console.error("Database error fetching timeline:", err);
            return res.status(500).json({ error: "Database error" });
        }
        res.json(results);
    });
});

app.listen(3000,()=>{
  console.log("Server running on port 3000");
});



