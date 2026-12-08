/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/baseLib/auth.ts":
/*!*****************************!*\
  !*** ./src/baseLib/auth.ts ***!
  \*****************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.checkPassword = exports.createPasswordHash = exports.validatePassword = exports.addUser = exports.auth = exports.minPasswordLength = void 0;
const bcrypt = __importStar(__webpack_require__(/*! bcrypt */ "bcrypt"));
const passport_1 = __importDefault(__webpack_require__(/*! passport */ "passport"));
const passport_local_1 = __webpack_require__(/*! passport-local */ "passport-local");
const userDAL = __importStar(__webpack_require__(/*! ../dal/userDAL */ "./src/dal/userDAL.ts"));
exports.minPasswordLength = 10;
const maxPasswordLength = 200;
const auth = () => {
    passport_1.default.serializeUser((user, done) => done(null, user));
    passport_1.default.deserializeUser((user, done) => done(null, user));
    passport_1.default.use("local", new passport_local_1.Strategy({
        usernameField: "username",
        passwordField: "password",
    }, async (username, password, done) => {
        const user = await userDAL.getUser({ username });
        const correct = user && (await (0, exports.checkPassword)(password, user.hashedPassword));
        if (correct) {
            done(null, { id: user.id });
        }
        else {
            done(null, false);
        }
    }));
};
exports.auth = auth;
const addUser = async (username, password) => {
    const passwordError = (0, exports.validatePassword)(password);
    if (passwordError) {
        throw Error(passwordError);
    }
    const hashedPassword = await (0, exports.createPasswordHash)(password);
    return await userDAL.addUser({
        username,
        hashedPassword,
        creationTime: new Date(),
    });
};
exports.addUser = addUser;
const validatePassword = (password) => {
    if (password.length < exports.minPasswordLength) {
        return `Password must be at least ${exports.minPasswordLength} characters`;
    }
    if (password.length > maxPasswordLength) {
        return `Password must be ${maxPasswordLength} characters or fewer`;
    }
    if (password.trim().length === 0) {
        return "Password cannot be blank";
    }
};
exports.validatePassword = validatePassword;
/** Create salted password hash. */
const createPasswordHash = async (password) => {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    return hash;
};
exports.createPasswordHash = createPasswordHash;
/** Check if password is correct. */
const checkPassword = async (password, hash) => {
    return await bcrypt.compare(password, hash);
};
exports.checkPassword = checkPassword;


/***/ }),

/***/ "./src/baseLib/database.ts":
/*!*********************************!*\
  !*** ./src/baseLib/database.ts ***!
  \*********************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


/**
 * @file Allows access to the Postgres DB.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.getKnex = void 0;
const knex_1 = __webpack_require__(/*! knex */ "knex");
const config_1 = __importDefault(__webpack_require__(/*! ../config */ "./src/config.ts"));
let knexInstance;
const getKnex = () => {
    if (knexInstance) {
        return knexInstance;
    }
    knexInstance = (0, knex_1.knex)({
        client: "pg",
        connection: {
            host: config_1.default.dbHost,
            port: config_1.default.dbPort,
            database: config_1.default.dbName,
            user: config_1.default.dbUser,
            password: config_1.default.dbPassword,
        },
    });
    return knexInstance;
};
exports.getKnex = getKnex;


/***/ }),

/***/ "./src/baseLib/rateLimit.ts":
/*!**********************************!*\
  !*** ./src/baseLib/rateLimit.ts ***!
  \**********************************/
/***/ ((__unused_webpack_module, exports) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.rateLimit = void 0;
const records = new Map();
const defaultKey = (req) => req.ip || "unknown";
const rateLimit = ({ windowMs, maxRequests, keyPrefix, key = defaultKey, skip, }) => {
    return (req, res, next) => {
        if (skip?.(req)) {
            next();
            return;
        }
        const now = Date.now();
        const mapKey = `${keyPrefix}:${key(req)}`;
        const existing = records.get(mapKey);
        const record = existing === undefined || existing.resetTime <= now
            ? { count: 0, resetTime: now + windowMs }
            : existing;
        record.count += 1;
        records.set(mapKey, record);
        const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
        res.setHeader("RateLimit-Limit", maxRequests.toString());
        res.setHeader("RateLimit-Remaining", Math.max(0, maxRequests - record.count).toString());
        res.setHeader("RateLimit-Reset", retryAfterSeconds.toString());
        if (record.count > maxRequests) {
            res.setHeader("Retry-After", retryAfterSeconds.toString());
            res.status(429).send("Too many requests. Please try again later.");
            return;
        }
        if (records.size > 10000) {
            for (const [key, value] of records.entries()) {
                if (value.resetTime <= now) {
                    records.delete(key);
                }
            }
        }
        next();
    };
};
exports.rateLimit = rateLimit;


/***/ }),

/***/ "./src/config.ts":
/*!***********************!*\
  !*** ./src/config.ts ***!
  \***********************/
/***/ ((__unused_webpack_module, exports) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports["default"] = {
    dbName: process.env.DB_NAME ?? "notepadcalculator",
    dbHost: process.env.DB_HOST ?? "127.0.0.1",
    dbPort: parseInt(process.env.DB_PORT ?? "5432", 10),
    dbPassword: process.env.DB_PASSWORD ?? "localdevpassword",
    dbUser: process.env.DB_USER ?? "notepadcalculator",
};


/***/ }),

/***/ "./src/dal/noteDAL.ts":
/*!****************************!*\
  !*** ./src/dal/noteDAL.ts ***!
  \****************************/
/***/ ((__unused_webpack_module, exports, __webpack_require__) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.saveNoteIds = exports.listNoteIds = exports.renameNote = exports.deleteNote = exports.updateNote = exports.saveNote = exports.getNote = void 0;
const database_1 = __webpack_require__(/*! ../baseLib/database */ "./src/baseLib/database.ts");
const noteTableName = "note";
const noteTable = () => (0, database_1.getKnex)().table(noteTableName);
const noteOrderTableName = "note_order";
const noteOrderTable = () => (0, database_1.getKnex)().table(noteOrderTableName);
const parseNote = (noteRow) => ({
    id: noteRow.id,
    userId: noteRow.user_id,
    title: noteRow.title,
    body: noteRow.body,
    creationTime: noteRow.creation_time,
    lastModifiedTime: noteRow.last_modified_time,
});
const getNote = async (userId, noteId) => {
    const rawNote = (await noteTable().select().where({
        user_id: userId,
        id: noteId,
    }))[0];
    if (rawNote === undefined) {
        return undefined;
    }
    return parseNote(rawNote);
};
exports.getNote = getNote;
const saveNote = async (userId, noteData) => {
    const currentTime = new Date();
    const insertResult = (await noteTable()
        .insert({
        user_id: userId,
        ...noteData,
        creation_time: currentTime,
        last_modified_time: currentTime,
    })
        .returning("id"));
    const note = await (0, exports.getNote)(userId, insertResult[0].id);
    if (note === undefined) {
        throw Error("Note not defined");
    }
    return note;
};
exports.saveNote = saveNote;
const updateNote = async (userId, noteId, update) => {
    const currentTime = new Date();
    await noteTable()
        .update({
        ...update,
        last_modified_time: currentTime,
    })
        // Redundant fields here, but doesn't do any harm
        .where({ user_id: userId, id: noteId });
    const note = await (0, exports.getNote)(userId, noteId);
    if (note === undefined) {
        throw Error("Note not found");
    }
    return note;
};
exports.updateNote = updateNote;
const deleteNote = async (userId, noteId) => {
    await noteTable().delete().where({ user_id: userId, id: noteId });
};
exports.deleteNote = deleteNote;
const renameNote = async (userId, oldTitle, newTitle) => {
    await noteTable()
        .update({ title: newTitle })
        .where({ user_id: userId, title: oldTitle });
};
exports.renameNote = renameNote;
const listNoteIds = async (userId) => {
    const rawList = (await noteOrderTable().select().limit(1).where({ user_id: userId }))[0];
    return rawList?.note_ids;
};
exports.listNoteIds = listNoteIds;
const saveNoteIds = async (userId, noteIds) => {
    await noteOrderTable()
        .insert({
        user_id: userId,
        note_ids: noteIds,
    })
        .onConflict("user_id")
        .merge();
};
exports.saveNoteIds = saveNoteIds;


/***/ }),

/***/ "./src/dal/resetPasswordDAL.ts":
/*!*************************************!*\
  !*** ./src/dal/resetPasswordDAL.ts ***!
  \*************************************/
/***/ ((__unused_webpack_module, exports, __webpack_require__) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.deleteCode = exports.getUserId = void 0;
const database_1 = __webpack_require__(/*! ../baseLib/database */ "./src/baseLib/database.ts");
const resetPasswordTableName = "reset_password";
const resetPasswordTable = () => (0, database_1.getKnex)().table(resetPasswordTableName);
const resetCodeMaxAgeMs = 24 * 60 * 60 * 1000;
const getUserId = async (code) => {
    const rawRow = (await resetPasswordTable().select().where({
        code,
    }))[0];
    if (rawRow?.creation_time === undefined) {
        return undefined;
    }
    const creationTime = new Date(rawRow.creation_time).getTime();
    if (Number.isNaN(creationTime) || creationTime < Date.now() - resetCodeMaxAgeMs) {
        await (0, exports.deleteCode)(code);
        return undefined;
    }
    return rawRow.user_id;
};
exports.getUserId = getUserId;
const deleteCode = async (code) => {
    await resetPasswordTable().delete().where({ code });
};
exports.deleteCode = deleteCode;


/***/ }),

/***/ "./src/dal/userDAL.ts":
/*!****************************!*\
  !*** ./src/dal/userDAL.ts ***!
  \****************************/
/***/ ((__unused_webpack_module, exports, __webpack_require__) => {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.updateHashedPassword = exports.updateUser = exports.addUser = exports.getUsers = exports.getUser = void 0;
const database_1 = __webpack_require__(/*! ../baseLib/database */ "./src/baseLib/database.ts");
const userTableName = "user";
const userTable = () => (0, database_1.getKnex)().table(userTableName);
const parseUser = (userRow) => ({
    id: userRow.id,
    username: userRow.username,
    hashedPassword: userRow.hashed_password,
    creationTime: userRow.creation_time,
});
const getUser = async (query) => {
    const userRow = (await userTable().select().where(query))[0];
    return userRow === undefined ? userRow : parseUser(userRow);
};
exports.getUser = getUser;
const getUsers = async (ids) => {
    const userRows = (await userTable().select().whereIn("id", ids));
    return userRows.map((userRow) => parseUser(userRow));
};
exports.getUsers = getUsers;
const addUser = async (user) => {
    let id;
    try {
        id = (await userTable()
            .insert({
            username: user.username,
            hashed_password: user.hashedPassword,
            creation_time: user.creationTime,
        })
            .returning("id"))[0].id;
    }
    catch (error) {
        console.error("ERROR: ", error);
        const postgresUniqueViolationErrorCode = 23505;
        if (parseInt(error?.code, 10) === postgresUniqueViolationErrorCode) {
            console.log("User already exists");
            return {
                type: "user-already-exists",
            };
        }
        throw error;
    }
    return {
        type: "user-created",
        id,
    };
};
exports.addUser = addUser;
const updateUser = async (id, user) => {
    await userTable()
        .update({
        username: user.username,
    })
        .where({ id });
};
exports.updateUser = updateUser;
const updateHashedPassword = async (id, hashedPassword) => {
    await userTable()
        .update({
        hashed_password: hashedPassword,
    })
        .where({ id });
};
exports.updateHashedPassword = updateHashedPassword;


/***/ }),

/***/ "./src/routes/api.ts":
/*!***************************!*\
  !*** ./src/routes/api.ts ***!
  \***************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
const express_1 = __importDefault(__webpack_require__(/*! express */ "express"));
const userDAL = __importStar(__webpack_require__(/*! ../dal/userDAL */ "./src/dal/userDAL.ts"));
const noteDAL = __importStar(__webpack_require__(/*! ../dal/noteDAL */ "./src/dal/noteDAL.ts"));
const archiver_1 = __importDefault(__webpack_require__(/*! archiver */ "archiver"));
const auth = __importStar(__webpack_require__(/*! ../baseLib/auth */ "./src/baseLib/auth.ts"));
const router = express_1.default.Router();
const isAuthenticated = (req, res, next) => {
    if (req.user?.id !== undefined) {
        return next();
    }
    res.status(401).send("Not authenticated");
};
// === Start User ===
router.post("/user", express_1.default.json(), function (req, res) {
    // XXX TODO create user
});
router.get("/user", isAuthenticated, async (req, res) => {
    if (req.user === undefined) {
        throw Error("Not authenticated");
    }
    const user = await userDAL.getUser({ id: req.user.id });
    if (!user) {
        res.status(404).send("User not found");
        return;
    }
    res.json({
        user: {
            id: user.id,
            username: user.username,
            creationTime: user.creationTime,
        },
    });
});
router.post("/user/updatePassword", express_1.default.json(), async (req, res) => {
    if (req.user === undefined) {
        throw Error("Not authenticated");
    }
    const user = await userDAL.getUser({ id: req.user.id });
    if (!user) {
        res.status(404).send("User not found");
        return;
    }
    if (!(await auth.checkPassword(req.body.oldPassword, user.hashedPassword))) {
        res.status(400).send("Old password is incorrect");
        return;
    }
    const passwordError = auth.validatePassword(req.body.newPassword);
    if (passwordError) {
        res.status(400).send(passwordError);
        return;
    }
    const hashedPassword = await auth.createPasswordHash(req.body.newPassword);
    await userDAL.updateHashedPassword(req.user.id, hashedPassword);
    res.send({});
});
// === End user ===
// === Start notes ===
router.get("/note/:id", async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const noteId = parseInt(req.params.id, 10);
    const note = await noteDAL.getNote(req.user.id, noteId);
    if (note === undefined) {
        res.status(404).send("Note not found");
        return;
    }
    res.json({ note });
});
router.post("/note/:id/update", express_1.default.json(), async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const noteId = parseInt(req.params.id, 10);
    const note = await noteDAL.updateNote(req.user.id, noteId, req.body.update);
    res.json({ note });
});
router.post("/note", express_1.default.json(), async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const note = await noteDAL.saveNote(req.user.id, req.body.noteData);
    const noteIds = await noteDAL.listNoteIds(req.user.id);
    await noteDAL.saveNoteIds(req.user.id, [...(noteIds ?? []), note.id]);
    res.json({ note });
});
router.post("/note/:id/delete", express_1.default.json(), async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const noteId = parseInt(req.params.id, 10);
    await noteDAL.deleteNote(req.user.id, noteId);
    const noteIds = await noteDAL.listNoteIds(req.user.id);
    if (noteIds) {
        await noteDAL.saveNoteIds(req.user.id, noteIds.filter((thisNoteId) => thisNoteId !== noteId));
    }
    res.json();
});
router.get("/noteIds", async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const noteIds = await noteDAL.listNoteIds(req.user.id);
    // if (noteIds === undefined) {
    //   res.status(404).send("Note IDs not found" as any);
    //   return;
    // }
    res.json({ noteIds: noteIds ?? [] });
});
router.post("/noteIds", express_1.default.json(), async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    await noteDAL.saveNoteIds(req.user.id, req.body.noteIds);
    res.json();
});
// Exports all the users notes in a .zip file
router.get("/exportNotes", async (req, res) => {
    if (req.user === undefined) {
        res.status(403).send("Not authenticated");
        return;
    }
    const noteIds = await noteDAL.listNoteIds(req.user.id);
    if (noteIds === undefined) {
        res.status(404).send("No notes found");
        return;
    }
    const archive = (0, archiver_1.default)("zip", {
        zlib: { level: 9 }, // Compression level
    });
    archive.on("error", function (err) {
        throw err;
    });
    // Set the archive name
    res.attachment("allNotes.zip");
    // Pipe the zip to the response
    archive.pipe(res);
    for (const noteId of noteIds) {
        const note = await noteDAL.getNote(req.user.id, noteId);
        if (note === undefined) {
            continue;
        }
        // Append files to the zip
        archive.append(note.body, { name: `${note.title}.txt` });
    }
    // Finalize the archive
    archive.finalize();
});
// === End notes ===
exports["default"] = router;


/***/ }),

/***/ "./src/routes/auth.ts":
/*!****************************!*\
  !*** ./src/routes/auth.ts ***!
  \****************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
const express_1 = __importDefault(__webpack_require__(/*! express */ "express"));
const passport_1 = __importDefault(__webpack_require__(/*! passport */ "passport"));
const auth = __importStar(__webpack_require__(/*! ../baseLib/auth */ "./src/baseLib/auth.ts"));
const router = express_1.default.Router();
router.post("/user", express_1.default.json(), async (req, res) => {
    const { username, password } = req.body;
    const passwordError = auth.validatePassword(password);
    if (passwordError) {
        res.status(400).send(passwordError);
        return;
    }
    const addUserReturnValue = await auth.addUser(username, password);
    switch (addUserReturnValue.type) {
        case "user-already-exists":
            res.json(addUserReturnValue);
            return;
        case "user-created":
            req.login({ id: addUserReturnValue.id }, () => {
                res.json(addUserReturnValue);
            });
            return;
        default:
            throw Error("Unexpected error");
    }
});
router.post("/login", express_1.default.json(), passport_1.default.authenticate("local"), function (_req, res) {
    res.send("Login successful");
});
router.post("/logout", async (req, res) => {
    req.logout();
    res.send();
});
exports["default"] = router;


/***/ }),

/***/ "./src/routes/passwordReset.ts":
/*!*************************************!*\
  !*** ./src/routes/passwordReset.ts ***!
  \*************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function() { return m[k]; } });
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
const express_1 = __importDefault(__webpack_require__(/*! express */ "express"));
const userDAL = __importStar(__webpack_require__(/*! ../dal/userDAL */ "./src/dal/userDAL.ts"));
const resetPasswordDAL = __importStar(__webpack_require__(/*! ../dal/resetPasswordDAL */ "./src/dal/resetPasswordDAL.ts"));
const auth = __importStar(__webpack_require__(/*! ../baseLib/auth */ "./src/baseLib/auth.ts"));
const router = express_1.default.Router();
router.post("/newPassword", express_1.default.json(), async (req, res) => {
    const userId = await resetPasswordDAL.getUserId(req.body.resetCode);
    if (userId === undefined) {
        res.status(404).send("Reset code not valid");
        return;
    }
    const user = await userDAL.getUser({ id: userId });
    if (!user) {
        res.status(404).send("User not found");
        return;
    }
    const passwordError = auth.validatePassword(req.body.newPassword);
    if (passwordError) {
        res.status(400).send(passwordError);
        return;
    }
    const hashedPassword = await auth.createPasswordHash(req.body.newPassword);
    await userDAL.updateHashedPassword(userId, hashedPassword);
    await resetPasswordDAL.deleteCode(req.body.resetCode);
    res.send({});
});
router.get("/user/:resetCode", async (req, res) => {
    const userId = await resetPasswordDAL.getUserId(req.params.resetCode);
    if (userId === undefined) {
        res.status(404).send("Reset code not found");
        return;
    }
    const user = await userDAL.getUser({ id: userId });
    if (user === undefined) {
        res.status(404).send("User not found");
        return;
    }
    res.json({
        username: user?.username,
    });
});
exports["default"] = router;


/***/ }),

/***/ "./src/server.ts":
/*!***********************!*\
  !*** ./src/server.ts ***!
  \***********************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {


var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", ({ value: true }));
const express_1 = __importDefault(__webpack_require__(/*! express */ "express"));
const cookie_session_1 = __importDefault(__webpack_require__(/*! cookie-session */ "cookie-session"));
const passport_1 = __importDefault(__webpack_require__(/*! passport */ "passport"));
const path_1 = __importDefault(__webpack_require__(/*! path */ "path"));
const url_1 = __webpack_require__(/*! url */ "url");
const auth_1 = __webpack_require__(/*! ./baseLib/auth */ "./src/baseLib/auth.ts");
const rateLimit_1 = __webpack_require__(/*! ./baseLib/rateLimit */ "./src/baseLib/rateLimit.ts");
const api_1 = __importDefault(__webpack_require__(/*! ./routes/api */ "./src/routes/api.ts"));
const auth_2 = __importDefault(__webpack_require__(/*! ./routes/auth */ "./src/routes/auth.ts"));
const passwordReset_1 = __importDefault(__webpack_require__(/*! ./routes/passwordReset */ "./src/routes/passwordReset.ts"));
console.log("process.env.NODE_ENV: ", "development");
console.log("process.env.HOST: ", process.env.HOST);
const app = (0, express_1.default)();
const isProduction = "development" === "production";
const sessionKeys = process.env.SESSION_KEYS?.split(",")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
if (isProduction && (sessionKeys === undefined || sessionKeys.length === 0)) {
    throw Error("SESSION_KEYS must be set in production");
}
const getAllowedOrigin = () => {
    if (!process.env.HOST) {
        return undefined;
    }
    try {
        return new url_1.URL(process.env.HOST).origin;
    }
    catch {
        throw Error("HOST must be a valid URL");
    }
};
const allowedOrigin = getAllowedOrigin();
const safeMethods = ["GET", "HEAD", "OPTIONS"];
const securityHeaders = (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    res.setHeader("Content-Security-Policy", [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
    ].join("; "));
    if (isProduction) {
        res.setHeader("Strict-Transport-Security", "max-age=31536000");
    }
    next();
};
const authRateLimit = (0, rateLimit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    maxRequests: 30,
    keyPrefix: "auth",
});
const apiWriteIpRateLimit = (0, rateLimit_1.rateLimit)({
    windowMs: 5 * 60 * 1000,
    maxRequests: 600,
    keyPrefix: "api-write-ip",
    skip: (req) => safeMethods.includes(req.method),
});
const apiWriteUserRateLimit = (0, rateLimit_1.rateLimit)({
    windowMs: 5 * 60 * 1000,
    maxRequests: 300,
    keyPrefix: "api-write-user",
    key: (req) => req.user?.id?.toString() ?? req.ip ?? "unknown",
    skip: (req) => safeMethods.includes(req.method),
});
const rejectCrossSiteMutations = (req, res, next) => {
    if (safeMethods.includes(req.method)) {
        return next();
    }
    if (req.get("sec-fetch-site") === "cross-site") {
        res.status(403).send("Cross-site request rejected");
        return;
    }
    const origin = req.get("origin");
    if (origin !== undefined &&
        allowedOrigin !== undefined &&
        origin !== allowedOrigin) {
        res.status(403).send("Cross-origin request rejected");
        return;
    }
    next();
};
app.set("trust proxy", 1);
// Set up OAuth 2.0 authentication through the passport.js library.
(0, auth_1.auth)();
const isAuthenticated = (req, res, next) => {
    if (req.user?.id !== undefined) {
        return next();
    }
    res.status(401).send("Not authenticated");
};
app.use((0, cookie_session_1.default)({
    name: "session",
    keys: sessionKeys ?? ["local-dev-session-key"],
    maxAge: 2 * 365 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
}));
const slowMode = "development" === "development";
// Set up passport and session handling.
app.use(passport_1.default.initialize());
app.use(passport_1.default.session());
app.use(securityHeaders);
app.use(rejectCrossSiteMutations);
app.use("/auth", authRateLimit, auth_2.default);
app.use("/api", isAuthenticated, apiWriteIpRateLimit, apiWriteUserRateLimit, (_req, _res, next) => {
    if (!slowMode) {
        next();
        return;
    }
    setTimeout(() => {
        next();
    }, 500);
}, api_1.default);
app.use("/passwordReset", authRateLimit, passwordReset_1.default);
app.use(express_1.default.static("../web/dist/"));
const port = process.env["NODE_PORT"] ?? 4002;
app.get("*", (_req, res) => {
    res.sendFile("index.html", {
        root: path_1.default.resolve(__dirname, "../../web/dist"),
    });
});
app.listen(port, () => {
    console.log(`app listening on port ${port}`);
});


/***/ }),

/***/ "archiver":
/*!***************************!*\
  !*** external "archiver" ***!
  \***************************/
/***/ ((module) => {

module.exports = require("archiver");

/***/ }),

/***/ "bcrypt":
/*!*************************!*\
  !*** external "bcrypt" ***!
  \*************************/
/***/ ((module) => {

module.exports = require("bcrypt");

/***/ }),

/***/ "cookie-session":
/*!*********************************!*\
  !*** external "cookie-session" ***!
  \*********************************/
/***/ ((module) => {

module.exports = require("cookie-session");

/***/ }),

/***/ "express":
/*!**************************!*\
  !*** external "express" ***!
  \**************************/
/***/ ((module) => {

module.exports = require("express");

/***/ }),

/***/ "knex":
/*!***********************!*\
  !*** external "knex" ***!
  \***********************/
/***/ ((module) => {

module.exports = require("knex");

/***/ }),

/***/ "passport":
/*!***************************!*\
  !*** external "passport" ***!
  \***************************/
/***/ ((module) => {

module.exports = require("passport");

/***/ }),

/***/ "passport-local":
/*!*********************************!*\
  !*** external "passport-local" ***!
  \*********************************/
/***/ ((module) => {

module.exports = require("passport-local");

/***/ }),

/***/ "path":
/*!***********************!*\
  !*** external "path" ***!
  \***********************/
/***/ ((module) => {

module.exports = require("path");

/***/ }),

/***/ "url":
/*!**********************!*\
  !*** external "url" ***!
  \**********************/
/***/ ((module) => {

module.exports = require("url");

/***/ })

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId].call(module.exports, module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	var __webpack_exports__ = __webpack_require__("./src/server.ts");
/******/ 	
/******/ })()
;
//# sourceMappingURL=serverBundle.js.map