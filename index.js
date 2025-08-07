import express from "express";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config(); // Load environment variables

const app = express();
const port = 3000;

// Supabase client setup
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.set("view engine", "ejs");

let currentUserId = 1;
let users = [];

async function checkVisited() {
  const { data, error } = await supabase
    .from("visited_countries")
    .select("country_code")
    .eq("user_id", currentUserId);

  if (error) throw error;

  return data.map((row) => row.country_code);
}

async function getCurrentUser() {
  const { data, error } = await supabase.from("users_table").select("*");

  if (error) throw error;

  users = data;
  return users.find((user) => user.id == currentUserId);
}

app.get("/", async (req, res) => {
  try {
    const countries = await checkVisited();
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return res.status(404).send("User not found");
    }

    res.render("index.ejs", {
      countries,
      total: countries.length,
      users,
      color: currentUser.color,
    });
  } catch (err) {
    console.error("Error in GET /:", err);
    res.status(500).send("Internal Server Error");
  }
});

app.post("/add", async (req, res) => {
  const input = req.body["country"];
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return res.status(404).send("User not found.");
  }

  const { data: result, error } = await supabase
    .from("various_countries")
    .select("country_code")
    .ilike("country_name", `%${input}%`);

  if (error) {
    console.error(error);
    return res.status(500).send("Error querying country.");
  }

  const data = result[0];
  if (!data) {
    return res.status(404).send("Country not found.");
  }

  const countryCode = data.country_code;

  const { error: insertError } = await supabase.from("visited_countries").insert([
    { country_code: countryCode, user_id: currentUserId },
  ]);

  if (insertError) {
    console.error(insertError);
    return res.status(500).send("Error saving country.");
  }

  res.redirect("/");
});

app.post("/user", async (req, res) => {
  if (req.body.add === "new") {
    res.render("new.ejs");
  } else {
    currentUserId = Number(req.body.user);
    res.redirect("/");
  }
});

app.post("/new", async (req, res) => {
  const { name, color } = req.body;

  const { data, error } = await supabase
    .from("users_table")
    .insert([{ name, color }])
    .select("id")
    .single();

  if (error) {
    console.error("Error creating new user:", error);
  } else {
    currentUserId = data.id;
  }

  res.redirect("/");
});

app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
});
