/* eslint-env node */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cron = require("node-cron");
const { createClient } = require("@supabase/supabase-js");
const twilio = require("twilio");

const client = twilio(
  process.env.TWILIO_SID,
  process.env.TWILIO_AUTH
);

const app = express();
app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

// ✅ CRON JOB (RUN DAILY 9AM)
cron.schedule("0 9 * * *", async () => {
  console.log("Running reminder job...");

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const dateStr = tomorrow.toISOString().split("T")[0];
  console.log("Looking for date:", dateStr);

  const { data, error } = await supabase
    .from("appointments")
    .select("*")
    .eq("date", dateStr)
    .eq("reminder_sent", false);

  if (error) {
    console.error(error);
    return;
  }

  if (data) {
  for (const appt of data) {
    const message = `Reminder: Hi ${appt.name}, your appointment is tomorrow at ${appt.time}`;

    await client.messages.create({
      body: message,
      from: process.env.TWILIO_WHATSAPP_NUMBER,
      to: `whatsapp:+91${appt.phone}`
    });

    console.log("WhatsApp sent to:", appt.phone);

    const { error: updateError } = await supabase
        .from("appointments")
        .update({ reminder_sent: true })
        .eq("id", appt.id);

    if (updateError) {
        console.error("Update failed:", updateError);
    }
  }
}
});

app.get("/", (req, res) => {
  res.send("Backend working ✅");
});

app.get("/send-reminders", async (req, res) => {
  console.log("Manual reminder trigger...");

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const dateStr = tomorrow.toISOString().split("T")[0];
  console.log("Looking for date:", dateStr);

  const { data, error } = await supabase
    .from("appointments")
    .select("*")
    .eq("date", dateStr)
    .eq("reminder_sent", false);

  if (error) {
    console.error(error);
    return res.send("Error fetching data");
  }

  if (!data || data.length === 0) {
    return res.send("No reminders to send");
  }

  for (const appt of data) {
    const message = `Reminder: Hi ${appt.name}, your appointment is tomorrow at ${appt.time}`;

    await client.messages.create({
      body: message,
      from: process.env.TWILIO_WHATSAPP_NUMBER,
      to: `whatsapp:+91${appt.phone}`
    });

    console.log("WhatsApp sent to:", appt.phone);

    await supabase
      .from("appointments")
      .update({ reminder_sent: true })
      .eq("id", appt.id);
  }

  res.send("Reminders processed ✅");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});