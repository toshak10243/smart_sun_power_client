require("dotenv").config();

const app = require("./app");
const { connectDB, db } = require("./config/db");
const { runPhase2Migrations } = require("./services/autoMigrator");
const { startScheduledNotifications } = require("./services/scheduledNotifications");

const PORT = process.env.PORT || 5000;

async function startServer() {
    await connectDB();
    const [existingOperations] = await db.query("SHOW TABLES LIKE 'project_files'");
    if (!existingOperations.length) await runPhase2Migrations();
    await require("./services/webWorkflowMigration").runWebWorkflowMigration();

    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server Running on Port ${PORT}`);
        console.log(`Local Access: http://localhost:${PORT}`);
        console.log(`Network Access: http://10.20.51.188:${PORT}`);
        
        // 👇 Server start hote hi scheduled notifications shuru
        startScheduledNotifications();
    });
}

startServer();