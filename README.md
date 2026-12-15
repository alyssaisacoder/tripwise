# Trip Wise

The trip plan for the whole group, made for older travellers. Instead of asking the organiser, everyone can open Trip Wise and see what's next, or ask things like "What time must I wake up tomorrow?" or "What time and where is the train tomorrow?".

Trip Wise is Splitwiser's sister app. It uses the same Firebase project, so a trip's flights, hotels, trains and activities logged in Splitwiser appear in the plan by themselves.

## What everyone else sees
- **Today**: notices, what's happening now, the big **Next** card (time, place, meeting point, what to bring), today's list, tonight's hotel, and tomorrow's wake-up time and first plan.
- **All days**: the whole trip day by day. Flights, trains and activities are in time order; the hotel has its own box at the end of each day, never mixed into the times.
- **Ask**: type (or use the keyboard microphone) and get a plain answer with the details. There are also big buttons for common questions. **Read aloud** speaks the answer. The questions are understood on the phone itself. Nothing is sent to any AI or outside service, and it works without signal.
- **Tonight's hotel is always at the top of Today.** It has **Copy name** and **Copy address** buttons (to paste into Grab, DiDi, Kakao T or a map app), **Show taxi driver** (full screen, in the local language if added), the right map app, and **Call hotel**. On check-out day it shows the hotel you're leaving and the check-out time.
- **Hotel timings make sense for the day**: check-in is "after you land at 11:20 pm" when the flight arrives after the hotel's check-in time, and check-out is "tomorrow before your 9:40 am flight" when you leave before the hotel's limit. Otherwise it shows the hotel's own times. It says **Includes breakfast** if you tick that on the hotel (Change hotel → Breakfast is included; also works on hotels copied from Splitwiser). On moving days a slim "Check out today" reminder sits above tonight's hotel. After midnight it still shows the hotel you're sleeping in.
- **Trains work like flights**: departure time in the day's order, plus the arrival time if added (for trains copied from Splitwiser, add it in Trip Wise). A trip or activity with no time goes after the flight or train that gets you there.
- **Map**: a real map (OpenStreetMap). For each day the stops are numbered **1, 2, 3…** in time order and joined by a dotted line, and 🏨 marks where you sleep. **Whole trip** shows every place, numbered by day, with the hotels joined in order. Tap a pin to open it in the right map app or copy its name. Under the map is the same list of places. The first time a place is added, Trip Wise looks up its address on OpenStreetMap (one at a time, about one a second) and saves the position in the plan, so everyone's phone shows the same pins without looking them up again. The local-language address is used when there is one, as it is the most accurate. If a pin lands in the wrong spot, organisers can **drag it** to the right place; if an address can't be found, organisers tap **📍 Put it on the map** and then tap the spot. Map areas you've already looked at stay saved on the phone for use without signal. Pick a day and see every place on it (activities, meals, stations, airports, that night's hotel). Tap one to open it in the map app that works best there: **Amap (高德)** in mainland China (Google Maps doesn't work there), **Naver Map** (with Kakao Map as a second link) in Korea, and **Google Maps** in Japan and elsewhere. Each place also has Copy buttons. Days outside China and Korea get "See today's stops in order on Google Maps". The country is worked out from the place's name and address (Japanese/Korean writing, city names) and the trip's countries. If it picks wrongly, the other map links are right underneath. Plan cards also show a small 🗺️ map link.
- **Bottom of Today**: My tickets, 🚨 **Emergency numbers** for the trip's countries (tap to call), and ⚙️ Settings & reminders (add the trip to the phone calendar, text size, read aloud, leave trip). Emergency numbers, checked Dec 2026 against official sources:
  - China: police 110, ambulance 120, fire 119, traffic accidents 122
  - Japan: police 110, fire & ambulance 119, Japan Visitor Hotline 050-3816-2787 (24 h, English/Chinese/Korean)
  - Korea: police 112, fire & ambulance 119, Korea Travel Hotline 1330 (interpreting)
- "I'm lost / need help" in Ask shows the hotel card (with copy buttons) and the emergency numbers.
- Text size can be changed with the **AA** button at the top.

- **Tickets**: a 🎫 **Show ticket** button on the plan item, a **My tickets** list at the bottom of Today, and "Show my tickets" in Ask. Tickets open full screen, page by page (big enough to scan a QR code), with **✕ Close** always in the top corner and a button to save or share the original PDF.

Questions it understands include wake-up times, breakfast, lunch and dinner, what's next, today's or tomorrow's plan, trains, buses and cars, flights (terminal, seats, the flight home), which hotel tonight, check-in and check-out, meeting points, what to bring, when we leave, what time it is there, and "I'm lost". It also understands places by name ("When is the Chiikawa market?", "How do we get to Disney?") and days like tomorrow, Friday, 24 Dec, Christmas Eve or day 3.

## Changing the plan by typing (organisers only)
On the **Ask** tab, organisers see a toggle: **💬 Ask a question | ✏️ Change the plan**. In "Change the plan", type an instruction like a text message:
- "Change breakfast tomorrow from 10am to 9am" → *"Do you want me to change Hotel buffet breakfast on Sunday 27 Dec from 10:00 am to 9:00 am?"*
- "Change train timing from 3pm to 2.54pm from Shanghai to Shenyang" → *"Do you want me to change Train CC456 (Shanghai → Shenyang) on Monday 28 Dec from 3:00 pm to 2:54 pm?"* (the old time, the train number or the stations are used to find the right one)
- Mention a place and it's saved: "Change breakfast tomorrow from 10am to 9am at the hotel café" (asks to change the time **and** the place). "Change dinner tomorrow location to Ichiran" changes just the place.
- "Move breakfast for tomorrow to 9am, as the travel time to the train takes one hour"
- "Push dinner tonight back 30 minutes" · "Lunch tomorrow 1 hour earlier" · "Move lunch on 24 Dec to 11:30"
- "Meet at 8:30am for DisneySea" (changes the meeting time) · "Cancel lunch on 24 Dec" · "Add lunch at 1pm tomorrow at Ichiran" · "Wake up 6:30am on 27 Dec"

Trip Wise shows **Before → After**, then checks that day:
- **Clashes** with anything else ("⚠ Clashes with Train to Maihama (8:40 am)"), meet-ups that fall during it, a wake-up time that's now too late, and hotel check-out.
- **Travel time.** If you give a reason with a duration ("…as the train is an hour away"), it works out whether there's enough time. Example: "✓ Breakfast ends 10:00 am (assuming 60 min). Plus 60 min travel = 11:00 am, in time for the train at 11:00 am." Or: "⚠ …30 min late for the train". If an item has no end time, meals and activities are assumed to last 1 hour.

Nothing changes until you tap **Yes, change it** (or type "yes"). For items that repeat daily (like breakfast), you choose **Only that day** or **Every day**. You can tick **Add the reason to the plan** so everyone sees why it changed. Every change can be **undone**. Bookings copied from Splitwiser (trains, flights, hotels) can be changed here too. The question notes what Splitwiser says, and Trip Wise keeps your change even when it copies from Splitwiser again. If something isn't in the plan, it asks whether to add it ("I couldn't find breakfast on Sat 26 Dec. Do you want me to add Breakfast at 9:00 am?"). If the old time you typed doesn't match the plan, it tells you. After you confirm, it shows exactly what the schedule now says. If more than one item matches, it asks which one. Guests never see this toggle, and the database rules only let organisers make changes.

## Where the hotel, flight and train information lives
- **Enter it in Splitwiser**: Overview tab → Flights / Hotels (from a booking screenshot or PDF, or typed). Trains and activities go in with a date and time. Booking numbers, PNRs, prices and room splits stay there.
- **Trip Wise copies it automatically**, without the money or booking codes. You'll find it in:
  - **All days → "Hotels, flights & trains"** at the top: every hotel (dates, nights, check-in/out, address; tap for the taxi card), every flight (terminal, seats, landing time) and every train/bus/car.
  - The **day-by-day** list: check-in/check-out, flights and trains on their days, and "🌙 Night at …" under each day.
  - **Today** (tonight's hotel at the top, with copy buttons and the taxi card), **Map** (every place by day), and **Ask** ("which hotel tonight", "when is our flight", "train tomorrow").
- In the database (Firebase): Splitwiser's entries are in `trips/<trip>/items` (members and the creator only). Trip Wise's copy and your own plans are in `trips/<trip>/plan`. Ticket files are in `trips/<trip>/wfile`, and each person can only download the tickets meant for them.
- Trip Wise-only extras (meeting points, what to bring, the hotel address in the local language for taxis, tickets) are added in Trip Wise via **Change / add tickets** on the item.

## Offline use and tickets
- **The plan works offline.** After a phone has opened the trip once with internet, the plan, the question helper, the hotel/taxi card and the calendar keep working with no signal. Changes made while offline appear next time there's signal.
- **Tickets are saved on each phone automatically.** An organiser opens a plan item → **Change / add tickets** → **Attach ticket PDF or photo**, and picks **who each ticket is for** (Everyone, or tick names, e.g. Mum's China rail ticket only for Mum). The next time each person opens Trip Wise with internet, their tickets download and are saved on their phone. Nobody has to tap anything. After that, they open with no internet.
- PDFs are also turned into page pictures on the organiser's phone when attached. So on everyone else's phone, a ticket opens straight inside Trip Wise without needing a PDF viewer. PDFs up to 5 MB, 6 pages pictured, up to 8 files per plan item.
- **Today** shows "All 3 tickets are saved on this phone" (or a warning if some aren't yet). **Organise → Tickets saved on phones** shows each person: ✓ saved, "2 of 3 saved", or "Hasn't opened Trip Wise yet". Check everyone is ✓ before you fly.
- **iPhone**: a Home Screen app keeps its own storage, separate from Safari. Add Trip Wise to the Home Screen **first**, open it from there, and join with **I have an invite link**. The join screen tells iPhone users this. (Saving to the Home Screen also stops iPhone clearing website data after a few weeks unused.) Trip Wise also asks the phone to keep its saved tickets.
- Removing a ticket from the plan, or taking someone off it, removes it from their phone the next time they open Trip Wise with internet.

## Who can do what (like WhatsApp group admins)
| | See the plan | Change the plan | See Splitwiser spending |
|---|---|---|---|
| Trip creator (you), and your other phones linked with your creator code | ✓ | ✓ | ✓ (in Splitwiser) |
| Organisers you appoint | ✓ | ✓ | ✗ |
| Splitwiser members | ✓ | ✗ | ✓ (in Splitwiser) |
| Guests | ✓ | ✗ | ✗ |

- **People join by name**: the invite link, their **name exactly as it's written in Splitwiser → People** (capitals don't matter) and the **group password**. No approval step. Only those names work, so Trip Wise can't have more people than the trip. Each name works on one phone; **Reset** frees it for a new phone.
- Organisers can make a guest or a Splitwiser member an organiser, and remove them again. Appointed organisers can step down. The creator can't be removed.
- All of this is enforced by `firestore.rules`, not only by the app.

## Feels like an app
- **Fits every phone**: checked on screens from the small iPhone SE (320 px wide) to large Androids and tablets, at every text size. Nothing slides sideways, and buttons drop under the text on narrow screens.
- **Stays upright**: on Android the installed app stays upright. iPhone doesn't allow a web app to lock rotation, so if a phone is turned sideways Trip Wise shows "Please turn your phone upright". Tickets and the taxi card are exempt, as sideways can help there.
- **No accidental zooming**: pinch and double-tap zoom are off in the app (text size is set with the **AA** button: Smallest, Small, Normal, Large or Largest, saved on each phone), but tickets can still be pinch-zoomed.
- **Screen stays on** while a ticket or the taxi card is open, so it doesn't go dark at a gate or in a taxi (on recent iPhones and Androids).
- Works around notches and the iPhone home bar.

## Getting Claude to fill in the plan (Import a plan)
You don't need to type the plan in yourself or give Claude access to anything. Send Claude your bookings, screenshots, PDFs or the itinerary and ask for a **Trip Wise plan file**. Then:
1. Save the file to your phone or computer.
2. In Trip Wise: **Organise → 📥 Import from a file** (or **Paste instead**, to paste the text).
3. Check the preview. Everything is listed by day with a tick box. Items already in the plan (for example flights and hotels copied from Splitwiser) are found and unticked, so nothing is doubled.
4. Tap **Add**. The items become normal plan items: change them with **Change / add tickets**, the ✏️ planning chat, or delete them. **Undo this import** removes the whole batch.

The file only holds plan details: times, places, addresses, notes. It never holds passwords, booking numbers or payments, and only organisers can import.

## Using Trip Wise on your phone and your computer
You can be the organiser on as many devices as you like:
- **Where you use Splitwiser** (same browser): Trip Wise recognises you as the creator automatically.
- **Any other phone, tablet or computer**: open Trip Wise → **For organisers → Link a Splitwiser trip** → paste the Splitwiser invite link, the trip's Splitwiser password and your creator code. That device becomes an organiser too and shows under Organise → Organisers as "Creator's other device", where you can unlink it.

## Organising
- On the phone where you use Splitwiser, your Splitwiser trips appear on Trip Wise's home screen. Open one and you're the organiser.
- On another phone (or a home-screen app on iPhone, which keeps its own storage), use **For organisers → Link a Splitwiser trip** with the Splitwiser invite link, the trip's Splitwiser password and your creator code.
- **Copied from Splitwiser automatically** (when you open the trip): flights, hotels (one entry per hotel, even with several rooms), and trains and activities **that have a date and time**. Plain spending (taxi fares, meals) stays in Splitwiser. Prices, payers, booking numbers and PNRs are never copied. To change a copied booking, change it in Splitwiser. In Trip Wise you can add a meeting point, what to bring, notes and the local-language address, or hide it.
- **Add your own plans**: Wake-up, Meal, Meet-up, Activity, Train/bus/car, Flight, Hotel, Notice, Free time. Wake-ups, meals, meet-ups, notices and free time can **repeat every day** until a date (e.g. breakfast 7:30 every day 23–25 Dec).
- **Organise tab**: the invite link and group password, who has joined, reset a name, organisers, trip details (your name on the join screen, extra emergency notes such as the insurance hotline) and the trip time zone. Names are added, renamed and removed in Splitwiser → People.

## Security (same approach as Splitwiser)
- Only approved people can read a trip's plan. Only organisers can write to it (database rules).
- Guests never touch Splitwiser data: the plan is a separate copy without any money details.
- Each ticket file can only be downloaded by the people it's for (and organisers). Only organisers can add tickets, and only genuine PDFs and JPG photos are accepted (checked on the phone and by the database rules). Photos are re-drawn on the phone before upload.
- No web links can be saved anywhere in the plan. They're removed as you type and when saving, and the database rules reject them.
- The page only loads code from itself, Firebase (Google) and jsDelivr (the pinned PDF reader, with fingerprint checks, used only when an organiser attaches a PDF). It only talks to Firebase, and refuses to run inside another website.
- The map uses OpenStreetMap: the map pictures come from OpenStreetMap, and addresses of places in the plan (only those) are sent to OpenStreetMap's free address search to find their positions. No names of people, tickets or money are sent.
- It's a web app, so it can't reach anything else on the phone (contacts, photos, location, passwords).

## Setup
1. **Firebase rules**: in the Firebase console (project `splitwiser-306f8`) → Firestore → Rules, replace everything with `firestore.rules` from this folder and **Publish**. It contains Splitwiser's rules unchanged, plus two lines that let your linked phones read a trip, plus the Trip Wise rules. Nothing else in Firebase needs changing (same project, same anonymous sign-in, same creator code).
2. **Host**: create a public GitHub repo named `tripwise`, upload all the files in this folder (keep the `icons` folder), then go to Settings → Pages → Deploy from branch `main` / root. It will be at `https://alyssaisacoder.github.io/tripwise/`.
3. **Splitwiser update (recommended)**: upload the new `sw.js` from `splitwiser-update/` to the `splitwiser` repo. It stops Splitwiser from clearing Trip Wise's offline copy, because both apps live on the same website.
4. Open Trip Wise on your phone and open your trip, so it copies the bookings from Splitwiser. Then share the Trip Wise link and group password (Splitwiser → People, or Trip Wise → Organise).

`core.js` holds the question answering and schedule logic. `app.js` holds the screens and the database.
