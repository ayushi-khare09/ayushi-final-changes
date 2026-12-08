/**
 * The built-in mentor used in demo mode. It is not a language model: it recognises what a
 * student is asking (a pasted error, being stuck, how to build something, what a term means,
 * planning questions) and answers from the project's own blueprint.
 *
 * Every answer is written for someone new to the topic: one plain sentence first, then at
 * most three or four short steps, a small example where one helps, and one question back.
 * Live mode sends the same conversation to the configured AI service instead.
 */
import type { PipelineResults, ProjectIdea, StudentProfile } from '../types/models'

export interface MentorContext {
  /** Earlier messages in this project's conversation, oldest first. */
  history?: { role: 'student' | 'mentor'; text: string }[]
  profile?: StudentProfile | null
}

const has = (text: string, ...terms: string[]) => terms.some(term => {
  const prefix = term.endsWith('*')
  const body = (prefix ? term.slice(0, -1) : term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${body}${prefix ? '[a-z0-9]*' : 's?'}($|[^a-z0-9])`, 'i').test(text)
})
/** Picks one of several phrasings, the same one each time for the same message. */
const pick = (options: string[], seed: string) => options[[...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % options.length]
const numbered = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join('\n')
const code = (text: string) => `\`\`\`\n${text}\n\`\`\``

/** One answer shape for everything: the short version, what to do, an example, and a question back. */
function answer(parts: { short: string; steps?: string[]; stepsLabel?: string; example?: string; exampleLabel?: string; ask?: string }) {
  return [
    `**In short:** ${parts.short}`,
    parts.steps?.length ? `**${parts.stepsLabel ?? 'Do this'}:**\n${numbered(parts.steps)}` : '',
    parts.example ? `**${parts.exampleLabel ?? 'Example'}:**\n${code(parts.example)}` : '',
    parts.ask ?? '',
  ].filter(Boolean).join('\n\n')
}

interface Topic {
  /** The same idea in everyday words, for "please explain more simply". */
  plain: string
}

/** Errors students paste, with the most likely cause first. */
const ERRORS: (Topic & { test: RegExp; name: string; short: string; fix: string[]; example?: string })[] = [
  { test: /cannot read propert|undefined is not|is not a function|of undefined|of null|nonetype/i, name: 'an empty value', short: 'Your code is using something before it exists. Most often the data has not arrived yet.', plain: 'Think of opening a lunch box before anyone has put food in it. The box is there, but it is empty. Your code is opening the box too early.', fix: ['Print it first. Add `console.log(value)` on the line above the error and see what it shows.', 'Give it a safe starting value, such as an empty list.', 'If the data comes from the server, wait for it before you use it.'], example: 'const [books, setBooks] = useState([])   // start with an empty list, not nothing\n\n{books.map(book => <li>{book.title}</li>)}' },
  { test: /module not found|cannot find module|no module named|modulenotfounderror|importerror|could not resolve/i, name: 'a missing package or file', short: 'Your project cannot find a package or file that the code asks for.', plain: 'Your code says "bring me this tool", but the tool is not in the toolbox yet. You need to add it, or you spelt its name wrong.', fix: ['If it is a package, install it inside this project folder.', 'If it is your own file, check the path and the spelling. Capital letters matter.', 'Stop the server and start it again.'], example: 'npm install express\n\n# or, in Python\npip install flask' },
  { test: /cors|access-control-allow-origin/i, name: 'a CORS block', short: 'This is a CORS block. The browser stops the request because your backend has not said your frontend is allowed. The fix goes in the backend, not the frontend.', plain: 'Your backend is like a building with a guest list. Your frontend is at the door, but its name is not on the list. Add its address to the list and it can come in.', fix: ['Add CORS to the backend and allow your frontend address.', 'Restart the backend.', 'Check the frontend is calling the backend port, not its own.'], example: '// Node.js + Express\nconst cors = require(\'cors\')\napp.use(cors({ origin: \'http://localhost:5173\' }))' },
  { test: /\b404\b|not found/i, name: 'a 404', short: 'A 404 means the server is running, but nothing lives at that exact address.', plain: 'You went to the right building but knocked on a door that does not exist. The address in your request and the address in your backend do not match.', fix: ['Put the request address and the backend route side by side. They must match letter for letter.', 'Check the method too: GET and POST are different doors.', 'Restart the server if you just added the route.'], example: 'Frontend calls:   GET /api/books\nBackend has:      GET /books        <- these must be the same' },
  { test: /\b500\b|internal server error/i, name: 'a 500', short: 'A 500 means your backend crashed while handling the request. The real error is in the backend terminal, not in the browser.', plain: 'The shop is open, but the person at the counter fell over while getting your order. Look at what went wrong behind the counter: the backend terminal.', fix: ['Look at the terminal where the backend runs. Read the first red line.', 'Send the same request again and watch that terminal.', 'Paste that first line here and I will explain it.'] },
  { test: /\b401\b|\b403\b|unauthori[sz]ed|forbidden|invalid token|token expired|jwt (expired|malformed)/i, name: 'a sign-in or permission error', short: '401 means the server does not know who you are. 403 means it knows, but you are not allowed.', plain: 'A 401 is arriving without your ID card. A 403 is showing your ID card and being told this room is staff only.', fix: ['Sign in again, then retry.', 'Open the browser Network tab and check your token or cookie is sent with the request.', 'For 403, check the role of the user you are testing with.'] },
  { test: /econnrefused|connection refused|failed to fetch|network error|err_connection/i, name: 'a connection failure', short: 'Nothing is answering at that address. Your backend or database is not running, or the port is wrong.', plain: 'You are phoning a number and nobody picks up. Either the other side is switched off, or you dialled the wrong number.', fix: ['Check the backend is running and note the port it prints.', 'Open that address in your browser. Does it answer?', 'Make sure the frontend uses that same address.'] },
  { test: /eaddrinuse|address already in use|port.*in use/i, name: 'a port that is taken', short: 'Another copy of your server is still running on that port.', plain: 'Two people cannot sit on the same chair. An old copy of your server is still sitting on that port.', fix: ['Close the other terminal that is running the server.', 'Or start this one on a different port.'], example: 'PORT=3001 npm start' },
  { test: /syntaxerror|unexpected token|unexpected end|indentationerror|invalid syntax/i, name: 'a syntax error', short: 'There is a typing mistake the computer cannot read: a missing bracket, quote or comma, or wrong spacing.', plain: 'It is like a sentence with a missing full stop or bracket. The computer stops reading at that point.', fix: ['Go to the line number in the message. Look at that line and the one above it.', 'Count the brackets and quotes. Each one that opens must close.', 'Undo your last change and add it back one line at a time.'] },
  { test: /relation .* does not exist|no such table|unknown column|no such column|foreign key|duplicate key|unique constraint|integrity/i, name: 'a database error', short: 'Your query does not match the tables in the database, or it breaks a rule on a table.', plain: 'You are asking the filing cabinet for a drawer or a label that is not there, or trying to file two papers under a number that must be unique.', fix: ['Open the database and check the real table and column names.', 'If you changed the tables, create them again or run the migration.', 'For "duplicate" errors, the value already exists. For "foreign key" errors, the thing you point to does not exist yet.'] },
  { test: /merge conflict|non-fast-forward|rejected|detached head|failed to push/i, name: 'a Git problem', short: 'Your copy and the shared copy changed in different ways, and Git needs you to choose.', plain: 'Two people edited the same paragraph. Git cannot guess whose version to keep, so it asks you.', fix: ['Pull the latest changes first.', 'Open the files Git lists. Keep the lines you want and delete the `<<<<`, `====` and `>>>>` markers.', 'Commit, then push.'], example: 'git pull\n# fix the files, then:\ngit add .\ngit commit -m "Fix merge conflict"\ngit push' },
  { test: /keyerror|typeerror|valueerror|attributeerror|indexerror|out of range|shape mismatch|dimension/i, name: 'a data mismatch', short: 'A value is not what the code expects: a missing key, a list that is too short, or text where a number should be.', plain: 'The recipe expects three eggs and you gave it a spoon. Check what you are really handing to the code.', fix: ['Print the value and its type just before the error.', 'Compare one real input with what the code expects.', 'Handle the empty or missing case.'] },
  { test: /overfit|low accuracy|accuracy is|not learning|loss (is|not)|underfit/i, name: 'a weak model', short: 'When a model does badly, the data and the way you measure it are usually the problem, not the model.', plain: 'A student who memorises last year\'s answers does well on last year\'s paper and badly on a new one. Check your model on questions it has not seen.', fix: ['Measure accuracy on training data and on test data. A big gap means it memorised.', 'Look at 20 wrong answers. What do they have in common?', 'Compare with a very simple method, so you know what "good" is.'] },
]

/** How to build common pieces of a project. */
const GUIDES: (Topic & { key: string; terms: string[]; title: string; layer?: string; short: string; steps: string[]; example?: (subject: string) => string; check: string; pitfall: string })[] = [
  { key: 'auth', terms: ['login', 'log in', 'sign in', 'signup', 'sign up', 'register*', 'authentication', 'auth', 'password*', 'session*', 'role*'], title: 'sign-in', layer: 'Authentication', short: 'Sign-in has two halves: saving a user safely, then checking them when they come back.', plain: 'Sign-in is a front desk. First you register a visitor and keep a locked copy of their password. Later you check the password they type against the locked copy.', steps: ['Make a `users` table: email, password, role.', 'Register: hash the password, then save the user. Never save the password itself.', 'Sign in: find the user, compare the password with the hash, then remember them with a session or token.', 'Add one check that blocks pages for people who are not signed in.'], example: () => '// Node.js: save a hashed password\nconst hash = await bcrypt.hash(password, 10)\n\n// later, when they sign in\nconst ok = await bcrypt.compare(password, user.passwordHash)', check: 'Register a user, sign out, sign back in. Then try a protected page while signed out.', pitfall: 'Never store the real password. And check roles on the server, not just by hiding buttons.' },
  { key: 'database', terms: ['database', 'schema', 'table*', 'data model', 'er diagram', 'sql', 'postgres*', 'sqlite', 'mysql', 'mongodb'], title: 'the database', layer: 'Database', short: 'Start from the things you need to store. Each thing becomes a table.', plain: 'A database is a set of labelled drawers. One drawer per kind of thing, and each paper has a number so other drawers can point to it.', steps: ['List the things you store. Each one is a table.', 'Give each table an `id` and a few fields.', 'Link them: one table stores the `id` of another.', 'Add three rows by hand and run one query to check it works.'], example: subject => `users     (id, name, email, role)\n${subject}s     (id, title, status)\nrecords   (id, user_id, ${subject}_id, date)   <- links the two`, check: 'You can answer your main screen\'s question with one query.', pitfall: 'Store each fact once. Do not copy the same data into two tables.' },
  { key: 'api', terms: ['api', 'endpoint*', 'route*', 'backend', 'server', 'crud', 'rest'], title: 'the backend', layer: 'Backend', short: 'The backend is a list of addresses the frontend can call. Build one, test it, then build the next.', plain: 'The backend is a waiter with a menu. Each item on the menu is one address. The frontend orders from the menu and gets data back.', steps: ['Write the actions you need: list, add, edit, delete.', 'Give each one an address.', 'Build the first one and open it in the browser or Postman.', 'Connect it to the database, then do the next.'], example: subject => `GET    /${subject}s        -> list all\nPOST   /${subject}s        -> add one\nPUT    /${subject}s/:id    -> edit one\nDELETE /${subject}s/:id    -> delete one`, check: 'Each address works in Postman with good input and with bad input.', pitfall: 'Finish and test one address before starting the next.' },
  { key: 'frontend', terms: ['frontend', 'front end', 'ui', 'page*', 'screen*', 'form*', 'react', 'component*', 'html', 'css', 'design'], title: 'the screens', layer: 'Frontend', short: 'Build one screen that works with fake data first. Make it pretty later.', plain: 'Draw the screen on paper, then build it with made-up data so you can see it. Swap in the real data once it looks right.', steps: ['Sketch the main screen on paper.', 'Build it with fake data.', 'Swap the fake data for a real request.', 'Add the form, and show a message for loading and for errors.'], check: 'A friend can do the main task on the screen without your help.', pitfall: 'Do not start with colours and styling. Get it working first.' },
  { key: 'search', terms: ['search*', 'filter*', 'sort*', 'pagination'], title: 'search', short: 'Let the database do the searching. Send it the text and return only the matches.', plain: 'Do not carry every book to the user and ask them to look. Ask the librarian (the database) for just the ones that match.', steps: ['Pick the one or two fields people search by.', 'Send the search text to the backend.', 'Search in the database query.', 'Show "Nothing found" when there are no matches.'], example: subject => `GET /${subject}s?q=math\n\nSELECT * FROM ${subject}s WHERE title ILIKE '%math%'`, check: 'It finds a record by part of its name, and shows a message when nothing matches.', pitfall: 'Test an empty search and a search with a quote mark in it.' },
  { key: 'upload', terms: ['upload*', 'file*', 'image upload', 'attachment*', 'photo*'], title: 'file upload', short: 'Save the file in a folder, and save only its location in the database.', plain: 'Keep the photo in an album and write the page number in your notebook. The database is the notebook, not the album.', steps: ['Choose the allowed file types and a size limit.', 'Save the file to a folder with an upload library.', 'Save the file path in the database.', 'Send the path back so the screen can show it.'], check: 'Upload a file, refresh, and it is still there. A file that is too big is refused.', pitfall: 'Do not put the file itself inside the database.' },
  { key: 'dashboard', terms: ['dashboard*', 'chart*', 'graph*', 'report*', 'analytics', 'statistic*', 'visuali*'], title: 'the dashboard', short: 'Pick three or four numbers that matter, get them right, then show them.', plain: 'A dashboard is a report card. Decide which few marks matter, check they are correct, then display them.', steps: ['Pick three or four numbers the user cares about.', 'Write one query for each and check the answer by hand.', 'Show them as plain numbers.', 'Add a chart only where it shows a trend.'], check: 'Each number matches what you get when you count the records yourself.', pitfall: 'A wrong number is worse than no dashboard. Check the numbers first.' },
  { key: 'deploy', terms: ['deploy*', 'host*', 'hosting', 'publish', 'production', 'render', 'vercel', 'netlify', 'railway'], title: 'deployment', layer: 'Deployment', short: 'Deploying means putting the project online so others can open it with a link.', plain: 'Right now your project only runs on your laptop. Deploying moves it to a computer that is always on, so anyone with the link can open it.', steps: ['Push the code to GitHub.', 'Put passwords and addresses in environment variables, not in the code.', 'Deploy the backend first and open one address to test it.', 'Point the frontend at that backend, then deploy the frontend.'], check: 'The main task works from the link on your phone.', pitfall: 'Free hosting goes to sleep. Open the link a few minutes before your demo.' },
  { key: 'model', terms: ['model', 'train*', 'machine learning', 'ml', 'classif*', 'predict*', 'accuracy', 'neural*', 'algorithm*'], title: 'the model', layer: 'ML / AI tooling', short: 'Start with a very simple model and one way to measure it. Improve it one change at a time.', plain: 'Training a model is like teaching with practice papers. Keep some papers hidden for the final exam, so you know it really learned.', steps: ['Decide what goes in, what comes out, and one score to measure.', 'Split the data: most for training, some hidden for testing.', 'Train the simplest model first.', 'Change one thing at a time and write down the score.'], example: () => 'from sklearn.model_selection import train_test_split\n\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)\nmodel.fit(X_train, y_train)\nprint(model.score(X_test, y_test))', check: 'You can say your model\'s score and a simple baseline\'s score on the same test data.', pitfall: 'Never use the test data while training. Then the score means nothing.' },
  { key: 'data', terms: ['dataset*', 'data collection', 'clean*', 'preprocess*', 'csv', 'kaggle', 'missing value*'], title: 'the dataset', short: 'Look at the data with your own eyes before you write any code.', plain: 'Before cooking, check the ingredients. Bad ingredients ruin the dish no matter how good the recipe is.', steps: ['Find a dataset and note where it came from.', 'Open it and read 50 rows.', 'Count the empty values and decide what to do with them.', 'Save the cleaned version as a new file.'], check: 'Someone else can run your cleaning step and get the same file.', pitfall: 'A model cannot fix bad data.' },
  { key: 'vision', terms: ['image*', 'camera*', 'webcam*', 'face*', 'opencv', 'recogni*', 'detect*', 'computer vision'], title: 'image recognition', short: 'Get it working on one photo first. Add the camera only after that.', plain: 'Teach it to recognise one photo on the table before you ask it to recognise people walking past.', steps: ['Load and show one image.', 'Run a ready-made model on that one image.', 'Try it on 20 of your own photos.', 'Then connect the camera.'], example: () => 'import cv2\n\nimage = cv2.imread("photo.jpg")\ncv2.imshow("Test", image)\ncv2.waitKey(0)', check: 'You have a score on your own photos, and you know which lighting breaks it.', pitfall: 'Use a ready-made model. Training your own takes far too long.' },
  { key: 'sensor', terms: ['sensor*', 'arduino', 'esp32', 'raspberry', 'circuit*', 'wiring', 'hardware'], title: 'the hardware', short: 'Get one sensor printing a number before you connect anything else.', plain: 'Check one bulb lights up before you wire the whole house.', steps: ['Run the blink example to prove the board works.', 'Wire one sensor and print its value.', 'Check the value makes sense.', 'Send it to your app once it is steady.'], check: 'The value stays sensible for ten minutes and changes when you change what it measures.', pitfall: 'Most hardware problems are a loose wire or the wrong pin. Check those first.' },
  { key: 'git', terms: ['git', 'github', 'commit*', 'branch*', 'repository', 'repo', 'version control'], title: 'Git', short: 'Git saves snapshots of your project, so you can always go back to a version that worked.', plain: 'Git is a save button for the whole project that keeps every old save. If you break something, you load an earlier save.', steps: ['Create the repository on GitHub and clone it.', 'Save your work often with a commit.', 'Push at the end of every session.'], example: () => 'git add .\ngit commit -m "Add book list page"\ngit push', check: 'You can delete the folder, clone it again, and run the project.', pitfall: 'Commit before you try something risky.' },
  { key: 'notify', terms: ['notif*', 'email*', 'alert*', 'reminder*', 'sms'], title: 'notifications', short: 'Show notifications inside the app first. Email can come later.', plain: 'Start with a notice board inside the app. Posting letters to people is extra work you can add later.', steps: ['List the two or three events that need a notification.', 'Save each notification in a table.', 'Show them in the app and mark them as read.'], check: 'The right user gets one notification, and it shows as read after opening.', pitfall: 'In-app notifications are enough for a demo.' },
]

/** Plain-language meanings of terms students ask about, each with an everyday comparison. */
const GLOSSARY: (Topic & { terms: string[]; name: string; meaning: string })[] = [
  { terms: ['api', 'rest', 'rest api'], name: 'An API', meaning: 'is how your frontend asks your backend for something.', plain: 'It is like a waiter. You give the order, the waiter goes to the kitchen and brings back the food.' },
  { terms: ['crud'], name: 'CRUD', meaning: 'means the four things you do with data: create, read, update, delete.', plain: 'With a contact list you can add a contact, look at it, change it and remove it. That is CRUD.' },
  { terms: ['jwt', 'token'], name: 'A JWT', meaning: 'is a signed note the server gives you after sign-in. You show it on every request to prove who you are.', plain: 'It is like the wristband you get at an event. Show the wristband and you get in, without buying a ticket again.' },
  { terms: ['session'], name: 'A session', meaning: 'is the server remembering that you are signed in.', plain: 'It is like a cloakroom ticket. You hold a number, and the server keeps your details under that number.' },
  { terms: ['mvp', 'minimum viable product'], name: 'An MVP', meaning: 'is the smallest version that still does the main job.', plain: 'If you are building a car, the MVP is a skateboard: it already moves you. Extras come later.' },
  { terms: ['schema', 'data model'], name: 'A schema', meaning: 'is the plan of your database: which tables you have and what is in them.', plain: 'It is the blueprint of a filing cabinet: which drawers exist and what labels each paper has.' },
  { terms: ['foreign key'], name: 'A foreign key', meaning: 'is a column that points to a row in another table.', plain: 'A library loan card writes down the book\'s number. That number points to the book. That is a foreign key.' },
  { terms: ['primary key'], name: 'A primary key', meaning: 'is the column that gives every row its own unique number, usually `id`.', plain: 'It is like a roll number. No two students share one.' },
  { terms: ['orm'], name: 'An ORM', meaning: 'lets you use the database from your code without writing SQL yourself.', plain: 'It is a translator. You speak your programming language and it speaks SQL to the database for you.' },
  { terms: ['migration'], name: 'A migration', meaning: 'is a saved change to your database structure that anyone can run again.', plain: 'It is a written instruction such as "add a phone column", so every teammate\'s database ends up the same.' },
  { terms: ['cors'], name: 'CORS', meaning: 'is a browser safety rule. A page can only call a server at another address if that server allows it.', plain: 'The server has a guest list. If your frontend\'s address is not on the list, the browser will not let it in.' },
  { terms: ['environment variable', 'env', '.env'], name: 'An environment variable', meaning: 'is a setting kept outside your code, such as a password or an address.', plain: 'It is like keeping your house key in your pocket instead of taping it to the front door.' },
  { terms: ['frontend', 'backend'], name: 'Frontend and backend', meaning: 'are the two halves of an app. The frontend is what the user sees. The backend does the work and talks to the database.', plain: 'In a restaurant, the frontend is the dining room and the backend is the kitchen.' },
  { terms: ['state'], name: 'State', meaning: 'is what a screen remembers while it is open, such as the text in a form.', plain: 'It is the screen\'s short-term memory.' },
  { terms: ['component'], name: 'A component', meaning: 'is a reusable piece of a screen, such as a button or a card.', plain: 'It is a Lego brick. You build it once and use it in many places.' },
  { terms: ['overfitting', 'overfit'], name: 'Overfitting', meaning: 'is when a model memorises its training data and then does badly on new data.', plain: 'A student who memorises old answers does well on the old paper and badly on a new one.' },
  { terms: ['baseline'], name: 'A baseline', meaning: 'is the simplest possible method, used as the score your model has to beat.', plain: 'If always guessing "yes" is right 70% of the time, your model must do better than 70% to be worth anything.' },
  { terms: ['train test split', 'test set', 'training set'], name: 'A train/test split', meaning: 'means hiding part of the data during training, to test the model on it afterwards.', plain: 'You practise with some papers and keep others sealed for the final exam.' },
  { terms: ['deployment', 'hosting'], name: 'Deployment', meaning: 'means putting your project online so anyone can open it with a link.', plain: 'It is moving your project from your laptop to a computer that is always switched on.' },
  { terms: ['branch'], name: 'A branch', meaning: 'is a separate copy of your code in Git for trying something new.', plain: 'It is a rough draft. You write in the draft, and copy it into the final version only when it is good.' },
  { terms: ['middleware'], name: 'Middleware', meaning: 'is code that runs on every request before your main code, for example to check sign-in.', plain: 'It is the security guard at the entrance. Everyone passes the guard before reaching a room.' },
  { terms: ['async', 'await', 'promise'], name: 'Async code', meaning: 'is code that starts something slow, such as a request, and waits for the answer.', plain: 'You order food and get a buzzer. `await` means "wait here until the buzzer rings, then continue".' },
]

const STRUGGLE = ['stuck', 'struggl*', 'confus*', 'lost', 'not working', "doesn't work", 'doesnt work', "isn't working", 'cant', "can't", 'cannot', 'unable', 'fail*', 'broken', 'bug*', 'error*', 'crash*', 'problem*', 'issue*', 'help', "don't know", 'dont know', 'no idea', 'not sure how']
const FOLLOW_UP = /^(ok(ay)?|yes|yeah|yep|no|hmm+|how\??|why\??|and( then)?\??|then\??|what next\??|next\??|more|example\??|give (me )?an example|go on|continue|i see|got it|sure|done)[.!? ]*$/i
/** "I didn't get that": asks for the same thing again in easier words. */
const SIMPLER = /(simpl|easy words|easier|don'?t understand|didn'?t understand|did not understand|do not understand|not clear|unclear|explain again|say (it|that) again|what do you mean|too (hard|complex|technical|difficult)|in simple|layman|like i'?m (5|five|a beginner))/i

/** The subject of the project, for examples: "Library Management System" gives "book"-like wording by its first noun. */
function subjectOf(title: string) {
  const skip = new Set(['a', 'an', 'the', 'smart', 'online', 'system', 'systems', 'management', 'app', 'application', 'platform', 'portal', 'tracker', 'project', 'tool', 'and', 'of', 'for', 'with', 'using', 'based', 'ai'])
  const word = title.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).find(part => part.length > 2 && !skip.has(part)) ?? 'item'
  return word.replace(/s$/, '')
}

export function buildLocalMentorReply(text: string, project: ProjectIdea, results?: PipelineResults, context: MentorContext = {}): string {
  const message = text.trim()
  const lower = message.toLowerCase()
  const firstName = context.profile?.name.trim().split(/\s+/)[0]
  const subject = subjectOf(project.title)
  const nextMilestone = results?.plan.milestones.find(milestone => milestone.status !== 'done')
  const doneCount = results?.plan.milestones.filter(milestone => milestone.status === 'done').length ?? 0
  const stackFor = (layer?: string) => layer ? results?.scopeAndStack.techStack.find(entry => entry.layer.toLowerCase().includes(layer.toLowerCase())) : undefined
  const topicOf = (value: string) => {
    const v = value.toLowerCase()
    return ERRORS.find(entry => entry.test.test(value)) ?? GUIDES.find(entry => has(v, ...entry.terms)) ?? GLOSSARY.find(entry => has(v, ...entry.terms))
  }
  /** The last thing the student actually asked about, skipping "ok" and "explain again". */
  const earlier = [...(context.history ?? [])].reverse().find(entry => entry.role === 'student' && !FOLLOW_UP.test(entry.text.trim()) && !(SIMPLER.test(entry.text) && entry.text.length < 90))

  // ── Weekly check-in ──
  if (lower.includes('weekly check-in')) {
    const completed = message.match(/completed:\s*([^\n]*)/i)?.[1]?.trim()
    const blockers = message.match(/blockers?:\s*([^\n]*)/i)?.[1]?.trim()
    const next = message.match(/next(?: week)?(?:'s)? focus:\s*([^\n]*)/i)?.[1]?.trim()
    const acknowledgement = completed && completed.toLowerCase() !== 'nothing yet'
      ? `Nice work on ${completed}.`
      : 'Thanks for telling me honestly. A slow week happens.'
    const blockerAdvice = blockers && blockers.toLowerCase() !== 'none'
      ? ` About “${blockers}”: paste the exact error or tell me what happens, and I will help you fix it step by step.`
      : ' No blocker, good. Keep the next task small enough to finish in one sitting.'
    return `${acknowledgement}${blockerAdvice}${next ? ` Your next focus is ${next}.` : ''} ${nextMilestone ? `Your next milestone is “${nextMilestone.title}”. You are done with it when: ${nextMilestone.testingCheckpoint ?? nextMilestone.tasks[0]}` : 'What is the one thing you want to show next week?'}`
  }

  // ── Small talk ──
  if (/^(hi|hello|hey|hii+|good (morning|afternoon|evening)|namaste|vanakkam)\b[\s!.,]*$/i.test(message)) {
    return `Hi${firstName ? ` ${firstName}` : ''}! ${nextMilestone ? `You are on week ${nextMilestone.week}: ${nextMilestone.title}.` : `Good to see you working on “${project.title}”.`} What are you working on, or where are you stuck?`
  }
  if (/^(thanks|thank you|thankyou|thx|ty|great|nice|cool|awesome|perfect)\b[\s!.,a-z]*$/i.test(message) && message.length < 40) {
    return pick(['Happy to help. Come back when you hit the next problem.', 'Anytime. Tell me how it goes.', 'You are welcome. What are you doing next?'], message)
  }
  if (/^(bye|goodbye|see you|good night|gn)\b/i.test(message)) return 'See you. Save and push your work before you close the laptop.'
  if (has(lower, 'are you human', 'are you real', 'real person', 'are you a bot', 'are you ai', 'are you an ai', 'who are you', 'chatgpt')) {
    return `I am Stratum's built-in project mentor, not a person. I answer from your plan for “${project.title}” and from common fixes for problems students hit. Tell me what you are working on and I will keep it simple.`
  }

  // ── "Please explain that more simply" ──
  if (SIMPLER.test(lower) && message.length < 90 && earlier) {
    const topic = topicOf(earlier.text)
    if (topic) {
      const firstStep = 'fix' in topic ? topic.fix[0] : 'steps' in topic ? topic.steps[0] : undefined
      return `No problem, let me say it more simply.\n\n${topic.plain}${firstStep ? `\n\n**Just do this one thing first:** ${firstStep}` : ''}\n\nTell me when that is done, or tell me which word is confusing.`
    }
  }

  // ── A pasted error (but "what is CORS?" is a question about a term, not an error) ──
  const askingMeaning = /^\s*(what is|what's|whats|what are|what does|meaning of|define|explain|difference between)\b/i.test(lower) && message.length < 80
  const pasted = ERRORS.find(entry => entry.test.test(message))
  if (pasted && !askingMeaning && !has(lower, 'risk')) {
    return answer({ short: pasted.short, steps: pasted.fix, stepsLabel: 'Try this', example: pasted.example, ask: 'Still stuck after that? Paste the full error and the few lines of code around it.' })
  }

  if (!results) {
    return `Let's start simple. For “${project.title}”: what is the first thing a user does, and what should they see? Once your plan is ready I can point you to the exact week and task.`
  }

  // ── A short follow-up to the previous answer ──
  if (FOLLOW_UP.test(message)) {
    const guide = earlier && GUIDES.find(entry => has(earlier.text.toLowerCase(), ...entry.terms))
    if (guide) return `Good. Here is how you know ${guide.title} works:\n\n**Test it:** ${guide.check}\n\n**Watch out:** ${guide.pitfall}\n\nWhich step are you on now?`
    return nextMilestone
      ? `Okay. Your next small step is: **${nextMilestone.tasks[0]}** (week ${nextMilestone.week}). Try it for 30 minutes. If something blocks you, tell me what you tried and what happened.`
      : 'Okay. Which part do you want to go deeper on?'
  }

  // ── Risks (a specific question about the plan's risks) ──
  if (has(lower, 'risk*', 'mitigat*')) {
    const risk = results.risk.risks[0]
    return risk
      ? `The biggest risk right now is ${risk.title} (${risk.severity}). What to do about it: ${risk.mitigation}\n\nIs something blocking you today? Tell me what you tried.`
      : 'Your plan has no specific risk recorded yet. Tell me what is blocking you and we will shrink it to one thing you can test this week.'
  }

  const guide = GUIDES.find(entry => has(lower, ...entry.terms))
  const struggling = has(lower, ...STRUGGLE)
  const askingHow = /\bhow (do|can|to|should|would) |\bhow\b.*\b(implement|build|create|make|add|set ?up|connect|start|write|design|do)\b|\b(implement|build|create|set ?up)\b/i.test(lower)

  // ── Meaning of a term ──
  if (/\b(what is|what's|whats|what are|what does|meaning of|define|explain|difference between)\b/i.test(lower)) {
    const found = GLOSSARY.filter(entry => has(lower, ...entry.terms)).slice(0, 2)
    if (found.length) return `${found.map(entry => `**${entry.name}** ${entry.meaning}\n\n${entry.plain}`).join('\n\n')}\n\n${guide ? `In “${project.title}” you will use it when you build ${guide.title}. Want the steps?` : 'Want me to show how it fits into your project?'}`
  }

  // ── Stuck on something specific ──
  if (struggling && guide) {
    const choice = stackFor(guide.layer)
    return answer({ short: `When ${guide.title} does not work, one of these steps is usually missing or broken${choice ? ` (your plan uses ${choice.choice})` : ''}.`, steps: guide.steps, stepsLabel: 'Check these in order', ask: 'Which step is the first one that fails? If you see an error, paste it here.' })
  }

  // ── How to build something ──
  if (guide && (askingHow || lower.split(/\s+/).length <= 6)) {
    const choice = stackFor(guide.layer)
    return answer({ short: `${guide.short}${choice ? ` Your plan uses ${choice.choice}.` : ''}`, steps: guide.steps, example: guide.example?.(subject), ask: `You are done when: ${guide.check}\n\nWhich step are you on?` })
  }

  // ── Stuck, without saying on what ──
  if (struggling) {
    return `${pick(['Okay, let\'s fix it together.', 'No problem, that is what I am here for.', 'Okay. Let\'s make the problem smaller.'], message)} Tell me three things:\n${numbered(['What are you trying to do?', 'What happens instead?', 'Is there an error message? Paste it here.'])}${nextMilestone ? `\n\nIf it is about this week (“${nextMilestone.title}”), tell me which task.` : ''}`
  }

  // ── Where to start / what next ──
  if (has(lower, 'start*', 'begin*', 'first', 'next', 'now what', 'what should i do', 'where do i')) {
    if (!nextMilestone) return answer({ short: 'All your milestones are done. What is left is the final report and the demo.', steps: ['Open Reports and generate the final report.', 'Rewrite it in your own words.', 'Run your demo twice in a row without changing any code.'] })
    return answer({ short: `Start with week ${nextMilestone.week}: ${nextMilestone.title}.`, steps: nextMilestone.tasks.slice(0, 4), stepsLabel: 'This week', ask: `Do only the first one today.${nextMilestone.testingCheckpoint ? ` You are done with the week when: ${nextMilestone.testingCheckpoint}` : ''}\n\nWhat do you already have set up?` })
  }

  // ── Time and schedule ──
  if (has(lower, 'realistic', 'timeline', 'time', 'schedule', 'deadline*', 'behind', 'late', 'week*', 'on track', 'finish*')) {
    const total = results.plan.milestones.length
    const later = results.scopeAndStack.outOfScope.slice(0, 2)
    const enough = results.feasibility.timeFeasibility.score >= 70
    return answer({
      short: `You have finished ${doneCount} of ${total} milestones. ${enough ? 'You have enough time if you finish one milestone every week.' : 'Time is tight, so build less rather than rushing.'}`,
      steps: enough
        ? [`Finish “${nextMilestone?.title ?? 'the current milestone'}” this week.`, 'Mark it complete here so the plan stays up to date.', 'Do not add new features until the plan is done.']
        : ['Do not try to work faster. Cut a feature instead.', later.length ? `Leave these for later: ${later.join('; ')}.` : 'Leave the last planned feature for later.', 'Keep the testing week. Never cut that.'],
      ask: `${results.feasibility.timeFeasibility.summary}\n\nWhat is taking longer than you expected?`,
    })
  }

  // ── Testing ──
  if (has(lower, 'test*', 'validat*', 'quality', 'verify')) {
    return answer({
      short: nextMilestone?.testingCheckpoint ? `For this milestone, you are done when: ${nextMilestone.testingCheckpoint}` : 'Test the whole main task from start to finish, the way a user would.',
      steps: ['Write down what should happen before you try it.', 'Try one normal case.', 'Try one wrong case, such as an empty form.', 'Fix what fails before adding anything new.'],
      stepsLabel: 'How to test',
      ask: 'What are you testing first?',
    })
  }

  // ── Technology choices ──
  if (has(lower, 'stack', 'technology', 'tech', 'framework*', 'language', 'tool*', 'which', 'should i use', 'alternative*', 'instead')) {
    const stack = results.scopeAndStack.techStack.slice(0, 3)
    if (!stack.length) return 'Use the simplest tool that does the main job, and try it on a tiny example before you commit to it.'
    return `**In short:** your plan suggests these tools.\n\n${numbered(stack.map(entry => `**${entry.choice}** (${entry.layer.toLowerCase()}). ${entry.reason}`))}\n\nYou do not need to set up all of them today. Start with the one this week needs. And if you already know a different tool well, using that is usually fine.\n\nWhich one are you unsure about?`
  }

  // ── Scope ──
  if (has(lower, 'feature*', 'scope', 'should i add', 'add more', 'extra', 'too much', 'too big')) {
    return answer({ short: 'Build less, but make it work fully.', steps: results.scopeAndStack.inScope.slice(0, 4), stepsLabel: 'Build only these first', ask: `${results.scopeAndStack.outOfScope.length ? `Leave for later: ${results.scopeAndStack.outOfScope.slice(0, 3).join('; ')}.\n\n` : ''}A quick test for any new idea: will the demo fail without it? If not, write it down for later. What did you want to add?` })
  }

  // ── Report, viva, presentation ──
  if (has(lower, 'report', 'document*', 'viva', 'presentation', 'ppt', 'synopsis', 'abstract', 'demo')) {
    return answer({ short: 'Collect proof every week and the report almost writes itself.', steps: ['Each week, save one screenshot and two lines about what you tested.', 'Open Reports and generate a draft.', 'Rewrite the draft in your own words.'], ask: 'For a viva, be ready for three questions: what problem does it solve, why did you build it this way, and what can it not do yet? Which one are you preparing for?' })
  }

  // ── Team ──
  if (has(lower, 'team*', 'teammate*', 'group', 'partner', 'member*')) {
    return answer({ short: 'Give each person one whole feature to own, with a date.', steps: ['Split the work by feature, so each person builds something that works by itself.', 'Use one shared repository and merge every week.', 'Meet for ten minutes a week: what did each person finish?', 'If someone is quiet, give them one small, clear task with a date.'], ask: 'What is happening in your team?' })
  }

  // ── Learning ──
  if (has(lower, 'learn*', 'tutorial*', 'course*', 'resource*', 'beginner', 'new to', 'never used')) {
    return answer({ short: 'The fastest way to learn a tool is to build something tiny with it.', steps: ['Follow the official "getting started" guide once.', 'Close it and build the same small example again by yourself.', 'Then start the real task, even if you do not feel ready.'], ask: `${results.feasibility.skillFeasibility.summary}\n\nWhich tool do you need to learn first?` })
  }

  // ── Overwhelmed ──
  if (has(lower, 'overwhelm*', 'too hard', 'difficult', 'give up', 'stress*', 'worried', 'scared', 'nervous', 'demotivat*', 'tired')) {
    return `That feeling is normal. It usually means the task in front of you is too big, not that you cannot do it.\n\n${nextMilestone ? `Forget the whole project for today. Do only this: **${nextMilestone.tasks[0]}**.\n\n` : ''}Make it small enough to finish in 30 minutes, do it, then stop.\n\nWhich part worries you most?`
  }

  // ── Anything else: ask, rather than guess ──
  return `I want to make sure I answer the right question. ${nextMilestone ? `You are on week ${nextMilestone.week}: ${nextMilestone.title}. ` : ''}Is this about:\n${numbered(['something that is not working? Paste the error or say what happens.', 'how to build a part of your project?', 'a choice, such as what to build, how much time, or which tool?'])}\n\nOne more sentence and I can help properly.`
}
