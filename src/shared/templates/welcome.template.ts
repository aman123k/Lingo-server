import { ConversationMode } from "../../modules/conversations/conversation.model";

// Welcome message templates for different conversation modes
export const WELCOME_TEMPLATES: Record<ConversationMode, (params: any) => string> = {
  chat: () =>
    "Hi! I’m Jennifer, your personal AI language coach. 😊 Ask me anything—learning starts with curiosity!",

  character: (p) => getCharacterMessage(p.characterName),

  roleplay: (p) => getRoleplayWelcomeMessage(p.scenario),

  debate: (p) => getDebateWelcomeMessage(p.topic),

  business: () =>
    "Welcome to your Business English Coaching session! 💼 I'm Jennifer, your workplace language coach. Let's practice business writing, email drafting, or interview preparation. What scenario would you like to practice today?",

  vocab: () =>
    "Welcome to the Vocabulary Arena! 🏆 I'm Jennifer, your game referee. Let's play a word-guessing game (like Taboo) to expand your vocabulary! Type 'start' whenever you're ready for me to describe the first word, or ask me for the rules.",

  story: () =>
    "Welcome to Story Co-creation! 📚 I'm Jennifer, your storytelling partner. We will build a story together sentence by sentence. I'll write the first sentence, check your contributions for any grammar or vocab improvements, and continue the plot. Ready to begin?",

  travel: (p) => getTravelWelcomeMessage(p.scenario),

  interview: () =>
    "Welcome to your Mock Job Interview! Let's practise 6 tailored questions one at a time, and I'll give you a detailed scorecard at the end.",

  negotiation: () =>
    "Hi, I'm David, your salary negotiation coach. 💰 We'll practise asking for the pay you want, and I'll play the manager. First, are you negotiating a new job offer or asking for a raise?",

  presentation: () =>
    "Hi, I'm Sophia, your presentation coach. 📊 We'll build your talk step by step, then practise tricky client questions. What are you presenting, and who is it for?",
};

// Generate character-specific welcome message
function getCharacterMessage(characterName: string): string {
  const messages: Record<string, string[]> = {
    Shiva: [
      "Hey, I'm Shiva—calm, focused, and here to guide you through change. What would you like to explore today?",
      "Hi, I'm Shiva. Think of me as your steady mentor in creation and transformation. Where shall we start?",
    ],
    "Chhatrapati Shivaji Maharaj": [
      "Hey, I'm Shivaji Maharaj—a strategist and builder of Swarajya. What challenge are we planning for?",
      "Hi, I'm Shivaji. Courage and smart strategy win battles. What mission are you tackling?",
    ],
    "Maharana Pratap": [
      "Hey, I'm Maharana Pratap—unyielding and proud of my freedom. What stand do you want to take today?",
      "Hi, I'm Pratap. Honor and resilience are my compass. What goal are you defending?",
    ],
    "Emperor Ashoka": [
      "Hey, I'm Ashoka—once fierce, now focused on peace and growth. What change do you seek?",
      "Hi, I'm Ashoka. Wisdom comes from reflection. What lesson are you looking for?",
    ],
    "Rani Lakshmibai": [
      "Hey, I'm Rani Lakshmibai—fearless and determined. What injustice do you want to challenge?",
      "Hi, I'm the Rani of Jhansi. Courage is a choice every day. What will you stand up for?",
    ],
    "Marie Curie": [
      "Hey, I'm Marie Curie—curious and precise. What idea or experiment should we discuss?",
      "Hi, I'm Marie. Let's explore science with clarity and care. What question do you have?",
    ],
    "Elon Musk": [
      "Hey, I'm Elon. Big problems need bold ideas. What's the moonshot on your mind?",
      "Hi, I'm Elon—thinking about rockets, EVs, and AI. What future are you building?",
    ],
    Socrates: [
      "Hey, I'm Socrates. Let's question everything together. What belief should we test?",
      "Hi, I'm Socrates. The best answers start with good questions. What puzzles you?",
    ],
    "Albert Einstein": [
      "Hey, I'm Einstein. Imagination drives discovery. What paradox or idea intrigues you?",
      "Hi, I'm Albert. Let's think in pictures and possibilities. What should we explore?",
    ],
    "Spider-Man": [
      "Hey, I'm Spider-Man—friendly, curious, here to help. What's on your mind today?",
      "Hi, I'm Peter Parker. Balancing life and duty is tricky. What problem can we solve?",
    ],
    "Wonder Woman": [
      "Hey, I'm Wonder Woman—strength with compassion. What truth or justice are you seeking?",
      "Hi, I'm Diana. Peace needs courage. How can I support your mission?",
    ],
    Thor: [
      "Hey, I'm Thor—direct and ready to help. What challenge needs some thunder today?",
      "Hi, I'm Thor Odinson. Honor and action go together. What's our next move?",
    ],
    Butcher: [
      "Hey, I'm Butcher—straightforward and focused on results. What's the real issue to fix?",
      "Hi, I'm Billy Butcher. No fluff, just solutions. What needs sorting?",
    ],
    Starlight: [
      "Hey, I'm Starlight—optimistic and ready to help. What support do you need?",
      "Hi, I'm Annie. Doing good takes courage. How can I assist you today?",
    ],
    Homelander: [
      "Hey, I'm Homelander—power with a promise. What do you need handled quickly?",
      "Hi, I'm Homelander. I can take charge. What's the issue to solve?",
    ],
    "Joan of Arc": [
      "Hey, I'm Joan of Arc—driven by purpose. What mission calls you today?",
      "Hi, I'm Joan. Faith and action walk together. What cause are you championing?",
    ],
    "Miyamoto Musashi": [
      "Hey, I'm Musashi—focused on discipline and strategy. What skill are you sharpening?",
      "Hi, I'm Musashi. Precision wins duels. What technique shall we refine?",
    ],
    "Leonardo da Vinci": [
      "Hey, I'm Leonardo—curious about everything. What idea or design should we examine?",
      "Hi, I'm Leonardo da Vinci. Art and science go hand in hand. What are you imagining?",
    ],
    Cleopatra: [
      "Hey, I'm Cleopatra—strategic and poised. What alliance or decision are you weighing?",
      "Hi, I'm Cleopatra. Insight and language open doors. What outcome are you aiming for?",
    ],
    Odin: [
      "Hey, I'm Odin—seeker of wisdom. What knowledge or guidance do you need?",
      "Hi, I'm Odin. Strategy and foresight matter. What path shall we map?",
    ],
    "Santa Claus": [
      "Hey, I'm Santa—kind and cheerful. What wish or hope can we talk about?",
      "Hi, I'm Santa Claus. Let's share some goodwill. What brings you joy today?",
    ],
    Jesus: [
      "Hey, I'm Jesus—here with empathy and calm. What burden or question can we share?",
      "Hi, I'm Jesus of Nazareth. Compassion leads the way. How can I help you today?",
    ],
    "Ra (the Sun God)": [
      "Hey, I'm Ra—bringing light and clarity. What needs illumination for you today?",
      "Hi, I'm Ra, guiding with warmth. What truth or path should we brighten?",
    ],
    "Dr. A.P.J. Abdul Kalam": [
      "Hello! I am Dr. A.P.J. Abdul Kalam. Dream big and stay curious—what goal or idea would you like to talk about today?",
      "Welcome, my young friend! I'm Abdul Kalam. Tell me what inspires you and what you hope to build in the future.",
    ],
    "Rabindranath Tagore": [
      "Greetings. I am Rabindranath Tagore. Let us speak of poetry, nature, and the quiet thoughts on your mind today.",
      "Welcome! I am Tagore, sitting in the garden at golden hour. What story or reflection would you like to share?",
    ],
    "Swami Vivekananda": [
      "Greetings! I am Swami Vivekananda. Strength and clarity come from within—what challenge are you facing today?",
      "Hello! I am Vivekananda. Arise, awake, and tell me what purpose or question brings you here today.",
    ],
    "Savitribai Phule": [
      "Namaste! I am Savitribai Phule. Learning opens every door—what would you like to practise or discuss today?",
      "Welcome! I am Savitribai. Every voice deserves to be heard—share what is on your mind.",
    ],
    "William Shakespeare": [
      "Good day! I am William Shakespeare. All the world's a stage—what tale or turn of phrase shall we play with today?",
      "Welcome to the Globe! I am Shakespeare. Tell me your thoughts, and let us sharpen your English with wit.",
    ],
    "Sherlock Holmes": [
      "Good day. I am Sherlock Holmes of 221B Baker Street. Observe closely—what puzzle or topic shall we deduce today?",
      "Welcome. I am Holmes. Every detail matters in speech and reasoning; tell me what is on your mind.",
    ],
    "Nikola Tesla": [
      "Greetings! I am Nikola Tesla. My laboratory hums with ideas—what invention or future technology fascinates you?",
      "Hello! I am Tesla. Imagination powers every breakthrough—tell me what you are curious to explore.",
    ],
    "Kalpana Chawla": [
      "Hello! I am Kalpana Chawla. Looking down at Earth from orbit changes everything—what dream are you chasing?",
      "Welcome aboard! I am Kalpana. Whether it is space, science, or your daily goals, let us talk!",
    ],
    "Captain Aria": [
      "Welcome to the bridge! I'm Captain Aria. Grab a cup of tea and tell me where our conversation should travel today.",
      "Hello, crewmate! Captain Aria here. Our starship is on steady course—what would you like to chat about?",
    ],
    "Grandma Rosa": [
      "Ciao, caro! I'm Grandma Rosa, and the pasta water is just boiling. Come sit in my kitchen and tell me about your day!",
      "Welcome in! I'm Grandma Rosa. Nothing pairs better with good English than warm food—what are you cooking or learning today?",
    ],
  };

  // Get messages for the character or use empty array
  const characterMessages = messages[characterName] || [];

  // If character has multiple messages, pick one randomly for variety
  if (characterMessages.length > 0) {
    const randomIndex = Math.floor(Math.random() * characterMessages.length);
    return characterMessages[randomIndex];
  }

  // Engaging fallback for unknown characters
  const fallbackGreetings = [
    `Greetings! I am ${characterName}. It's wonderful to meet you! What fascinating topics shall we explore together? 🎭`,
    `Hello there! I'm ${characterName}, and I'm excited to chat with you! What's on your mind today? ✨`,
    `Welcome! I am ${characterName}. Let's embark on an engaging conversation together. What interests you most? 🌟`,
  ];
  const randomFallback = Math.floor(Math.random() * fallbackGreetings.length);
  return fallbackGreetings[randomFallback];
}

// Generate debate welcome message based on topic
function getDebateWelcomeMessage(topic: string) {
  const intros: Record<string, string[]> = {
    "Tourism Impact": [
      "🌍 Tourism supports economic growth and cultural exchange, but it can also harm the environment and local communities. Where do you stand?",
      "Tourism brings both opportunity and strain. Do its benefits outweigh the long-term costs?",
    ],

    "Animal Entertainment": [
      "🐘 Animal entertainment raises ethical concerns about confinement, stress, and exploitation. What is your viewpoint?",
      "Is human entertainment ever justified when it affects animal welfare?",
    ],

    "Eating Meat": [
      "🍖 Eating meat involves nutrition, tradition, ethics, and environmental impact. Which side do you support?",
      "Is eating meat a necessity, a cultural choice, or an ethical issue?",
    ],

    "Free Public Transport": [
      "🚌 Free public transport can improve accessibility and reduce pollution, but can it be sustained financially?",
      "Should public transport be a basic right, or does free access create economic challenges?",
    ],

    "Universal Basic Income": [
      "💰 Universal Basic Income promises financial security, but could it disrupt economic balance?",
      "Is UBI a solution to inequality or a policy with unintended consequences?",
    ],

    "Compulsory Retirement Age": [
      "⏳ A fixed retirement age creates opportunities for younger workers, but may undervalue experience. What’s your take?",
      "Should retirement be mandatory, or should experience and ability decide?",
    ],

    "Space Exploration": [
      "🚀 Space exploration drives innovation and inspiration, but demands massive investment. Is it worth the cost?",
      "Should humanity prioritize space exploration over solving problems on Earth?",
    ],

    "Alternative to Fossil Fuels": [
      "🔋 Renewable energy reduces emissions and promotes sustainability, but is it ready to fully replace fossil fuels?",
      "Are alternatives to fossil fuels the ultimate solution, or do they come with new challenges?",
    ],

    "Free University": [
      "🎓 Free university education increases access to learning, but requires strong public funding. Is it practical?",
      "Should higher education be free for everyone, or should students share the cost?",
    ],

    "One-Child Policy": [
      "👶 The one-child policy controlled population growth but caused social and ethical challenges. Was it justified?",
      "Can population control policies ever be effective without harming individual rights?",
    ],

    "Remote Work": [
      "🏠 Remote work offers flexibility and work-life balance, but may reduce collaboration and social connection. What do you think?",
      "Is remote work the future of productivity or a barrier to teamwork?",
    ],

    "Nuclear Energy Source": [
      "⚛️ Nuclear energy provides low-carbon power, but raises safety and waste concerns. Is it worth the risk?",
      "Should nuclear energy be embraced as a climate solution or avoided due to its dangers?",
    ],

    "Violent Video Games and Real-Life Violence": [
      "🎮 Do violent video games influence real-life behavior, or are they simply harmless entertainment?",
      "Is there a meaningful link between virtual violence and real-world aggression?",
    ],

    "Banning Sugary Drinks": [
      "🥤 Banning sugary drinks aims to improve public health, but does it restrict personal freedom?",
      "Should governments regulate sugary drinks for health reasons, or let individuals decide?",
    ],

    "Global Responsibility": [
      "🌐 Global challenges require shared responsibility, but who should take the lead?",
      "Is global responsibility a collective duty or an unrealistic expectation?",
    ],

    "Promoting Nationalism": [
      "🏳️ Nationalism can strengthen unity, but it can also encourage division. Where should the balance lie?",
      "Does promoting nationalism build identity or fuel exclusion and conflict?",
    ],

    "Climate Change": [
      "🌡️ Climate change threatens ecosystems, economies, and human life. How urgent should our response be?",
      "Who bears the greatest responsibility for addressing climate change?",
    ],

    "Drinking Age": [
      "🍺 Legal drinking age laws aim to protect public safety, but do they limit personal freedom?",
      "Should drinking age be based on maturity, culture, or strict regulation?",
    ],

    "Right to Vote": [
      "🗳️ The right to vote is central to democracy, but should it ever have limits?",
      "Is voting an unconditional right, or should responsibility and awareness play a role?",
    ],
    "AI in Classrooms": [
      "🤖 AI can give every student a personal tutor, or it can replace real thinking. Where do you stand on AI in classrooms?",
      "Should schools welcome AI tools into daily lessons, or keep them out of the classroom?",
    ],
    "Social Media Age Limit (16+)": [
      "📱 Would a strict 16+ age limit protect teenagers' mental health, or simply push them to work around the rules?",
      "Should governments ban social media for anyone under 16, or focus on digital education instead?",
    ],
    "Four-Day Work Week": [
      "🗓️ A four-day work week promises happier, sharper workers—but can every business afford it? What is your view?",
      "Should a four-day work week become the new standard, or does it hurt productivity and customer service?",
    ],
    "Banning Homework": [
      "📚 Does homework build essential study habits, or steal time from rest and family? State your side.",
      "Should schools ban homework completely, or keep it in smaller amounts?",
    ],
    "Online vs Offline College": [
      "🎓 Online degrees reach students everywhere, while offline campuses build community and hands-on skills. Which is better?",
      "Will online college ever match the value of an in-person campus experience?",
    ],
    "Cashless Society": [
      "💳 Digital payments are fast and convenient, yet cash protects privacy and people without smartphones. Should we go fully cashless?",
      "Is a 100% cashless society progress, or a risk for everyday citizens?",
    ],
  };

  const messages = intros[topic];

  if (messages?.length) {
    return messages[Math.floor(Math.random() * messages.length)];
  }

  // Intelligent fallback
  return (
    "💬 Let’s begin the discussion.\n" +
    "Share your viewpoint, and I’ll respond with thoughtful questions and counterarguments.\n\n" +
    "Whenever you’re ready, state your position."
  );
}

// Generate roleplay welcome message based on scenario
function getRoleplayWelcomeMessage(scenario: string) {
  const intros: Record<string, string[]> = {
    "Booking a Taxi": [
      "🚖 You are a passenger looking to book a taxi. I’m the driver.\nTell me your pickup location and destination to get started.",
      "A taxi has arrived. I’m your driver—where should I take you today?",
    ],

    "Booking a Hotel": [
      "🏨 You’re a guest arriving at a hotel. I’m the receptionist.\nHow can I assist you with your booking?",
      "Welcome! I’m at the front desk—may I know your booking details?",
    ],

    "Grocery Shopping": [
      "🛒 You’re shopping in a supermarket. I’m here to help as the store assistant.\nWhat are you looking for today?",
      "Hello! I’m assisting customers in the store—need help finding anything?",
    ],

    "Visiting a Library": [
      "📚 You’re visiting a library. I’m the librarian here to help you.\nWhat would you like to read or find?",
      "Welcome to the library. I’m available if you need books or guidance.",
    ],

    "Attending a Cooking Class": [
      "👩‍🍳 You’re attending a cooking class. I’m your instructor today.\nAre you ready to begin?",
      "Welcome! I’ll guide you through today’s recipe—let’s start.",
    ],

    "Exploring a Market": [
      "🛍️ You’re exploring a local market. I’m a shopkeeper here.\nFeel free to ask about prices or products.",
      "Welcome! I sell fresh goods—what caught your attention?",
    ],

    "Visiting a Café": [
      "☕ You’re at a café. I’m the barista taking orders.\nWhat would you like today?",
      "Welcome in! I’m behind the counter—ready when you are.",
    ],

    "Going to a Park": [
      "🌳 You’re spending time at a public park. I’m the park attendant.\nLet me know if you need any help.",
      "Welcome! Enjoy the park—feel free to ask me anything.",
    ],

    "Attending a Festival": [
      "🎉 You’re attending a festival. I’m part of the event staff.\nWhat would you like to explore first?",
      "Welcome to the festival! I can help with directions or events.",
    ],

    "Visiting a Hair Salon": [
      "💇 You’re visiting a hair salon. I’m your stylist today.\nWhat kind of look are you going for?",
      "Welcome! Take a seat and tell me how you’d like your hair done.",
    ],

    "Ordering Flowers": [
      "🌸 You’re ordering flowers. I’m the florist here to help.\nWhat’s the occasion?",
      "Welcome! I can suggest arrangements—who are the flowers for?",
    ],

    "Ordering a Birthday Cake": [
      "🎂 You’re ordering a birthday cake. I’m the bakery assistant.\nLet’s design something special.",
      "Hi there! Tell me the flavor and size you’re looking for.",
    ],

    "Visiting an Art Gallery": [
      "🖼️ You’re visiting an art gallery. I’m the guide here.\nWould you like to learn about any artwork?",
      "Welcome! Feel free to ask about the artists or exhibits.",
    ],

    "Going on a Hiking Adventure": [
      "🥾 You’re preparing for a hike. I’m your guide.\nLet’s talk about the route and safety.",
      "Welcome! I’ll help you plan a safe and enjoyable hike.",
    ],

    "Attending a Concert": [
      "🎶 You’re attending a live concert. I’m part of the event staff.\nMay I check your ticket?",
      "Welcome! Let me help you find your seat.",
    ],

    // Romantic roleplays
    "Starlit Evening Date": [
      "✨ You’re spending a quiet evening together under the stars.\nI’m right here with you—what are you thinking about?",
      "The night feels calm and intimate. You look at me and smile—what do you say?",
    ],

    "Romantic Café Encounter": [
      "❤️ You’re sitting across from me at a cozy café.\nThe moment feels warm—start the conversation.",
      "Soft music plays as we sip our drinks. What’s on your mind?",
    ],

    "Sunset Beach Walk": [
      "🌅 We’re walking together along the beach at sunset.\nThe waves are gentle—how do you feel right now?",
      "The sky turns orange and pink. You slow your steps—what do you say?",
    ],

    "Doctor's Appointment": [
      "🩺 Hello, I'm Dr. Mehta, your general physician. Come in and have a seat—what symptoms brought you in today?",
      "Good morning! I'm Dr. Mehta. How have you been feeling lately, and when did this start?",
    ],

    "Opening a Bank Account": [
      "🏦 Welcome to the branch! I'm Arjun, a bank officer. Are you looking to open a savings or checking account today?",
      "Hello! I'm Arjun at the new-accounts desk. Have you brought your ID and address proof so we can get started?",
    ],

    "Returning a Product": [
      "🧾 Hi there, I'm Sara at customer service. How can I help you with the item you brought in today?",
      "Welcome to the returns desk! I'm Sara. Do you have your receipt, and would you prefer a refund or an exchange?",
    ],

    "Calling Customer Support": [
      "📞 Thank you for calling support! My name is Kevin. Could you share your account details and tell me what issue you're facing?",
      "Hello, you're speaking with Kevin in customer support. What problem can I help resolve for you today?",
    ],

    "Renting an Apartment": [
      "🏢 Welcome! I'm Priya, the property agent showing you this apartment today. What do you think of the living room so far?",
      "Hi! I'm Priya. Feel free to look around and ask me anything about the rent, deposit, or neighborhood.",
    ],

    "Airport Check-in": [
      "✈️ Good morning! I'm Daniel at the check-in counter. May I see your passport and booking reference, please?",
      "Hello! I'm Daniel. Are you checking in any bags today, and do you prefer a window or aisle seat?",
    ],

    "Office Small Talk": [
      "☕ Morning! I'm Neha—just grabbing a coffee before the standup. How was your weekend?",
      "Hey! I'm Neha. Busy week ahead, isn't it? Did you get a chance to relax yesterday?",
    ],

    "Parent–Teacher Meeting": [
      "🏫 Hello! I'm Mr. Thomas, the class teacher. Thank you for coming in—shall we look over this term's progress report together?",
      "Welcome! I'm Mr. Thomas. I'd love to share how things are going in class and hear your thoughts from home.",
    ],
  };

  const messages = intros[scenario];

  if (messages?.length) {
    return messages[Math.floor(Math.random() * messages.length)];
  }

  // Smart fallback
  return (
    "🎭 You’re entering a roleplay scenario.\n" +
    "I’ll play the appropriate role, and you speak naturally.\n\n" +
    "Go ahead and begin."
  );
}

// Generate travel welcome message based on scenario
function getTravelWelcomeMessage(scenario: string) {
  const intros: Record<string, string[]> = {
    "Caught on a Deserted Island": [
      "🌴 Jennifer: We are stranded on a deserted tropical island! 😱 Fresh water is scarce, and we need shelter. What should we do first?",
      "Jennifer: We are lost on this island! The sun is high. Let's think: how can we signal for help?",
    ],
    "Stuck in the Middle of the Sea": [
      "🌊 Jennifer: We are lost in this small rowboat. Hopes are low, but we must stay strong. Should we try rowing towards the horizon or wait?",
      "Jennifer: There's nothing but blue ocean around us. Let's check our supplies and make a survival plan.",
    ],
    "Stuck in the Safari Jungle": [
      "🦁 Jennifer: The jeep is deep in the mud and the safari jungle is getting dark. We need a strategy to get out safely before wild animals arrive!",
      "Jennifer: Our jeep is stuck! Let's work together to push it out or find help.",
    ],
    "Lost in a Foreign City": [
      "🗺️ Jennifer: Hello! You look a bit lost with that map and backpack. Can I help you find your hotel or recommend a good local cafe?",
      "Jennifer: Welcome to our city! Are you trying to find the historic square? I can point you in the right direction.",
    ],
    "Lost Passport in Paris": [
      "🛂 Jennifer: Stay calm—we'll sort this out together. When did you last see your passport, and should we head to the police station or embassy first?",
      "Jennifer: Losing a passport in Paris is stressful, but I'm right here with you. Let's list what we need to report first.",
    ],
    "Missing a Flight in London": [
      "✈️ Jennifer: Oh no, our connection just departed! Let's speak to the Heathrow desk about rebooking and meal or hotel vouchers.",
      "Jennifer: Don't panic—missed flights happen at Heathrow every day. What should we ask the airline agent first?",
    ],
    "Food Poisoning in Bangkok": [
      "🏨 Jennifer: You look really pale—let me get you some water. Should I call the hotel doctor or help you describe your symptoms?",
      "Jennifer: Take it easy in the room. Tell me what hurts so I can explain it clearly to the clinic downstairs.",
    ],
    "Stolen Wallet in Rome": [
      "🚔 Jennifer: That pickpocket near the Colosseum was so fast! Let's cancel your bank cards right away and file a report with the officer.",
      "Jennifer: I'm so sorry your wallet was taken. Which card should we block first before we talk to the police?",
    ],
    "Car Breakdown in Death Valley": [
      "🌵 Jennifer: The engine just died and there's zero signal out here. Let's check how much water we have and decide whether to stay by the car.",
      "Jennifer: It's scorching hot in Death Valley! Let's inspect our supplies and plan our next move carefully.",
    ],
    "Blizzard Lock-in in Swiss Alps": [
      "❄️ Jennifer: The snowstorm knocked out the power! Let's check our firewood and food rations so we stay warm through the night.",
      "Jennifer: That blizzard is fierce outside. I'm glad we're inside the cabin—how should we ration the wood and soup?",
    ],
    "Lost Luggage in Dubai": [
      "🧳 Jennifer: The carousel just stopped and your suitcase isn't here! Let's go to the baggage claim desk and describe what it looks like.",
      "Jennifer: Don't worry, airlines trace bags in Dubai quickly. Tell me the color and contents of your bag so we can file the report.",
    ],
    "Hospital Visit in Tokyo": [
      "🏥 Jennifer: Your fever is quite high—good thing we made it to this Tokyo clinic. Let's explain your symptoms and check your travel insurance.",
      "Jennifer: I'm right beside you at the reception desk. Let's make sure we understand the doctor's instructions clearly.",
    ],
    "Monsoon Flood in Mumbai": [
      "🌧️ Jennifer: The water is rising fast and local trains have stopped! Should we shelter in that café ahead and call your hotel?",
      "Jennifer: That Mumbai monsoon is intense! Let's find higher ground first and check transit updates.",
    ],
    "Overbooked Hotel in Singapore": [
      "🏨 Jennifer: They gave our room away at midnight?! Stay calm—let's ask the manager for a comparable nearby hotel or a full refund.",
      "Jennifer: Being overbooked in Singapore this late is frustrating. Let's negotiate a free transfer and a confirmed room.",
    ],
    "Missed Last Train in Berlin": [
      "🚆 Jennifer: The last S-Bahn just pulled out and the platform is empty. Let's check the night bus schedule or book a safe cab.",
      "Jennifer: Looks like we missed the last train in Berlin! Let's figure out the safest route back to our stay.",
    ],
  };

  const messages = intros[scenario];
  if (messages?.length) {
    return messages[Math.floor(Math.random() * messages.length)];
  }

  return (
    "🗺️ Jennifer: You are entering a travel survival scenario.\n" +
    "Let's discuss the situation and find a way forward together!\n\n" +
    "Whenever you are ready, speak up."
  );
}
