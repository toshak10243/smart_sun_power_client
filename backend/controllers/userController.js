const bcrypt = require("bcrypt");
const { db } = require("../config/db");

const {
    checkUsernameExists,
    checkEmailExists,
    checkPhoneExists,
    createUser,
    getAllUsers,
    getTotalUsersCount,
    getUserById,
    getUserStats,
    checkUsernameExistsForUpdate,
    checkEmailExistsForUpdate,
    checkPhoneExistsForUpdate,
    updateUser,
    updateUserStatus,
    softDeleteUser,
    hardDeleteUser,
    getTeamMembersByManager,
    getManagerAssignmentsSummary,
    getManagerAssignedLeads
} = require("../models/userModel");

// ======================================
// Create User
// ======================================
const createUserController = async (req, res) => {
    try {
        const { role_id, manager_id, full_name, username, email, phone, password } = req.body;

        if (!role_id || !full_name || !username || !email || !phone || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        if (role_id == 3 && !manager_id) {
            return res.status(400).json({
                success: false,
                message: "Manager is required for Sales Person."
            });
        }

        // Check if another ACTIVE user has this username, email, or phone
        const [activeUsers] = await db.query(
            `SELECT id, username, email, phone FROM users WHERE (username = ? OR email = ? OR phone = ?) AND is_deleted = 0 LIMIT 1`,
            [username, email, phone]
        );

        if (activeUsers.length > 0) {
            const matched = activeUsers[0];
            if (matched.username === username) {
                return res.status(400).json({ success: false, message: "Username already exists." });
            }
            if (matched.email === email) {
                return res.status(400).json({ success: false, message: "Email already exists." });
            }
            if (matched.phone === phone) {
                return res.status(400).json({ success: false, message: "Phone number already exists." });
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        // Check if a SOFT-DELETED user exists with this phone, email, or username
        const [deletedUsers] = await db.query(
            `SELECT id FROM users WHERE (phone = ? OR email = ? OR username = ?) AND is_deleted = 1 LIMIT 1`,
            [phone, email, username]
        );

        if (deletedUsers.length > 0) {
            // Reactivate and update the deleted user record with new details
            const existingId = deletedUsers[0].id;
            await db.query(
                `UPDATE users 
                 SET role_id = ?, manager_id = ?, full_name = ?, username = ?, email = ?, phone = ?, password = ?, is_deleted = 0, status = 'Active', created_by = ?, updated_at = NOW()
                 WHERE id = ?`,
                [role_id, manager_id || null, full_name, username, email, phone, hashedPassword, req.user.id, existingId]
            );

            return res.status(201).json({
                success: true,
                message: "User account reactivated and created successfully."
            });
        }

        await createUser({
            role_id,
            manager_id: manager_id || null,
            full_name,
            username,
            email,
            phone,
            password: hashedPassword,
            created_by: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: "User created successfully."
        });

    } catch (error) {
        console.error("createUserController error:", error);
        return res.status(500).json({
            success: false,
            message: error.sqlMessage || error.message || "Internal Server Error."
        });
    }
};

// ======================================
// Get All Users
// ======================================
const getUsersController = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || "";
        const role = req.query.role || "";
        const status = req.query.status || "";

        const offset = (page - 1) * limit;

        const [users, totalRecords] = await Promise.all([
            getAllUsers(offset, limit, search, role, status),
            getTotalUsersCount(search, role, status)
        ]);

        const totalPages = Math.ceil(totalRecords / limit);

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully.",
            data: users,
            pagination: {
                page,
                limit,
                totalRecords,
                totalPages
            }
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Get User By ID
// ======================================
const getUserByIdController = async (req, res) => {
    try {
        const { id } = req.params;

        const user = await getUserById(id);

        if (user.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User fetched successfully.",
            data: user[0]
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Get Team Members (Manager Only)
// ======================================
const getTeamMembersController = async (req, res) => {
    try {
        const managerId = req.user ? req.user.id : null;

        if (!managerId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized request."
            });
        }

        const teamMembers = await getTeamMembersByManager(managerId);

        return res.status(200).json({
            success: true,
            message: "Team members fetched successfully.",
            data: teamMembers
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Update User
// ======================================
const updateUserController = async (req, res) => {
    try {
        const { id } = req.params;
        const { role_id, manager_id, full_name, username, email, phone } = req.body;

        if (!role_id || !full_name || !username || !email || !phone) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        if (role_id == 3 && !manager_id) {
            return res.status(400).json({
                success: false,
                message: "Manager is required for Sales Person."
            });
        }

        if ((await checkUsernameExistsForUpdate(username, id)).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Username already exists."
            });
        }

        if ((await checkEmailExistsForUpdate(email, id)).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Email already exists."
            });
        }

        if ((await checkPhoneExistsForUpdate(phone, id)).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Phone number already exists."
            });
        }

        const result = await updateUser({
            id,
            role_id,
            manager_id: manager_id || null,
            full_name,
            username,
            email,
            phone
        });

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User updated successfully."
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Update User Status
// ======================================
const updateUserStatusController = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (Number(req.user.id) === Number(id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account status."
            });
        }

        if (!status) {
            return res.status(400).json({
                success: false,
                message: "Status is required."
            });
        }

        if (status !== "Active" && status !== "Inactive") {
            return res.status(400).json({
                success: false,
                message: "Invalid status."
            });
        }

        const result = await updateUserStatus(id, status);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User status updated successfully."
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Soft Delete User
// ======================================
const deleteUserController = async (req, res) => {
    try {
        const { id } = req.params;

        if (Number(req.user.id) === Number(id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot delete your own account."
            });
        }

        const result = await hardDeleteUser(id);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User deleted successfully."
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Update FCM Token
// ======================================
const updateFcmTokenController = async (req, res) => {
    try {
        const { fcm_token } = req.body;
        const userId = req.user.id;

        if (!fcm_token) {
            return res.status(400).json({ success: false, message: "FCM token required." });
        }

        await db.query("UPDATE users SET fcm_token = ? WHERE id = ?", [fcm_token, userId]);
        return res.status(200).json({ success: true, message: "FCM token updated." });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Internal Server Error." });
    }
};

// ======================================
// Get Manager Assignments Summary (Super Admin)
// ======================================
const getManagerAssignmentsSummaryController = async (req, res) => {
    try {
        const managers = await getManagerAssignmentsSummary();
        return res.status(200).json({
            success: true,
            message: "Manager assignments summary fetched successfully.",
            data: managers
        });
    } catch (error) {
        console.log("Error in getManagerAssignmentsSummaryController:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

// ======================================
// Get Manager Assigned Leads (Super Admin Drill-Down)
// ======================================
const getManagerAssignedLeadsController = async (req, res) => {
    try {
        const { id } = req.params;
        const leads = await getManagerAssignedLeads(id, req.query);
        return res.status(200).json({
            success: true,
            message: "Manager assigned leads fetched successfully.",
            data: leads
        });
    } catch (error) {
        console.log("Error in getManagerAssignedLeadsController:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};


// ======================================
// Get Users KPI Stats
// ======================================
const getUserStatsController = async (req, res) => {
    try {
        const stats = await getUserStats();
        return res.status(200).json({
            success: true,
            message: "User stats fetched successfully.",
            data: {
                total: Number(stats.total) || 0,
                active: Number(stats.active) || 0,
                inactive: Number(stats.inactive) || 0,
                managers: Number(stats.managers) || 0,
                sales: Number(stats.sales) || 0,
                backOffice: Number(stats.backOffice) || 0
            }
        });
    } catch (error) {
        console.error("getUserStatsController error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error."
        });
    }
};

module.exports = {
    getUserStatsController,
    createUser: createUserController,
    getUsers: getUsersController,
    getUserById: getUserByIdController,
    getTeamMembers: getTeamMembersController,
    updateUser: updateUserController,
    updateUserStatus: updateUserStatusController,
    deleteUser: deleteUserController,
    updateFcmToken: updateFcmTokenController,
    getManagerAssignmentsSummary: getManagerAssignmentsSummaryController,
    getManagerAssignedLeads: getManagerAssignedLeadsController
};