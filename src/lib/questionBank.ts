/**
 * Skill-assessment questions: three per skill, one per difficulty (1 = easy, 2 = medium, 3 = hard).
 * Answers ship to the browser, which is fine for a self-check. For graded use, the backend
 * should serve questions without `answer` and score submissions server-side.
 */
import type { Proficiency } from '../types/models'

export interface QuizQuestion {
  id: string
  skill: string
  difficulty: Proficiency
  prompt: string
  code?: string
  options: string[]
  answer: number
  explanation: string
  /** An experience question asks what the student has done; it has no right or wrong answer to reveal. */
  kind?: 'experience'
}

export const QUESTION_BANK: QuizQuestion[] = [
  // Python
  { id: 'py-1', skill: 'Python', difficulty: 1, prompt: 'What does this print?', code: 'print(len([1, [2, 3], 4]))', options: ['3', '4', '2', 'An error'], answer: 0, explanation: 'The inner list [2, 3] counts as a single element, so the outer list has 3 items.' },
  { id: 'py-2', skill: 'Python', difficulty: 2, prompt: 'What does this list comprehension produce?', code: '[x * 2 for x in range(4) if x % 2 == 0]', options: ['[0, 2, 4, 6]', '[0, 4]', '[2, 6]', '[0, 4, 8]'], answer: 1, explanation: 'range(4) gives 0–3; the even values 0 and 2 are kept and doubled, giving [0, 4].' },
  { id: 'py-3', skill: 'Python', difficulty: 3, prompt: 'What does the last line print?', code: 'def add(item, bucket=[]):\n    bucket.append(item)\n    return bucket\n\nadd(1)\nprint(add(2))', options: ['[2]', '[1, 2]', 'An error', '[[1], 2]'], answer: 1, explanation: 'Default arguments are evaluated once, so every call shares the same list. Use bucket=None and create the list inside.' },

  // Java
  { id: 'java-1', skill: 'Java', difficulty: 1, prompt: 'Which keyword makes one class inherit from another?', options: ['implements', 'extends', 'inherits', 'super'], answer: 1, explanation: '`extends` creates a subclass; `implements` is for interfaces.' },
  { id: 'java-2', skill: 'Java', difficulty: 2, prompt: 'What does this print?', code: 'String a = new String("hi");\nString b = new String("hi");\nSystem.out.println(a == b);', options: ['true', 'false', 'Compile error', 'hi'], answer: 1, explanation: '`==` compares object references. Two `new String` calls create different objects; use a.equals(b) to compare text.' },
  { id: 'java-3', skill: 'Java', difficulty: 3, prompt: 'What happens when this runs?', code: 'int[] arr = new int[3];\nSystem.out.println(arr[3]);', options: ['Prints 0', 'Prints null', 'Compile error', 'Throws ArrayIndexOutOfBoundsException'], answer: 3, explanation: 'Valid indexes are 0–2. The code compiles, but accessing index 3 fails at runtime.' },

  // C / C++
  { id: 'c-1', skill: 'C / C++', difficulty: 1, prompt: 'Which header do you include to use printf in C?', options: ['<stdlib.h>', '<stdio.h>', '<string.h>', '<iostream>'], answer: 1, explanation: 'printf is declared in <stdio.h> (standard input/output).' },
  { id: 'c-2', skill: 'C / C++', difficulty: 2, prompt: 'What does this print?', code: 'int x = 5;\nint *p = &x;\n*p = 10;\nprintf("%d", x);', options: ['5', '10', 'The address of x', 'Compile error'], answer: 1, explanation: 'p points to x, so writing through *p changes x itself.' },
  { id: 'c-3', skill: 'C / C++', difficulty: 3, prompt: 'What is the value of n?', code: 'int a[5];\nsize_t n = sizeof(a) / sizeof(a[0]);', options: ['5', '20', '4', 'It depends on the compiler'], answer: 0, explanation: 'Total array size divided by one element\'s size is always the element count, whatever sizeof(int) is.' },

  // JavaScript
  { id: 'js-1', skill: 'JavaScript', difficulty: 1, prompt: 'What does typeof [] return?', options: ['"array"', '"object"', '"list"', '"undefined"'], answer: 1, explanation: 'Arrays are objects in JavaScript. Use Array.isArray() to check for arrays.' },
  { id: 'js-2', skill: 'JavaScript', difficulty: 2, prompt: 'What does this print?', code: 'console.log(0.1 + 0.2 === 0.3)', options: ['true', 'false', 'TypeError', 'undefined'], answer: 1, explanation: 'Floating-point rounding makes 0.1 + 0.2 equal 0.30000000000000004.' },
  { id: 'js-3', skill: 'JavaScript', difficulty: 3, prompt: 'What gets logged?', code: 'for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0)\n}', options: ['0 1 2', '3 3 3', '0 0 0', 'undefined three times'], answer: 1, explanation: '`var` is function-scoped, so all callbacks share one i, which is 3 by the time they run. `let` would log 0 1 2.' },

  // React
  { id: 'react-1', skill: 'React', difficulty: 1, prompt: 'What does useState return?', options: ['Only the current value', 'An array: [value, setter function]', 'An object { value, set }', 'A promise'], answer: 1, explanation: 'useState returns a pair, usually destructured as const [value, setValue] = useState(initial).' },
  { id: 'react-2', skill: 'React', difficulty: 2, prompt: 'Why do items rendered from a list need a key prop?', options: ['To apply CSS styles', 'HTML requires it', 'So React can match items between renders and update them correctly', 'For search engine optimisation'], answer: 2, explanation: 'Stable keys let React tell which items were added, removed or reordered.' },
  { id: 'react-3', skill: 'React', difficulty: 3, prompt: 'When does useEffect(() => { … }, []) run?', options: ['Before every render', 'After every render', 'Once, after the first render (cleanup on unmount)', 'Never — the empty array disables it'], answer: 2, explanation: 'An empty dependency array means no values can change, so the effect runs only after mounting.' },

  // HTML / CSS
  { id: 'html-1', skill: 'HTML / CSS', difficulty: 1, prompt: 'Which tag is for the main heading of a page?', options: ['<head>', '<h1>', '<header>', '<h6>'], answer: 1, explanation: '<h1> is the top-level heading. <head> holds metadata and <header> is a page section.' },
  { id: 'html-2', skill: 'HTML / CSS', difficulty: 2, prompt: 'Which selector has the highest specificity?', options: ['.menu .item', '#menu', 'div p a', 'a:hover'], answer: 1, explanation: 'An ID selector outranks any number of class or element selectors.' },
  { id: 'html-3', skill: 'HTML / CSS', difficulty: 3, prompt: 'In a flex container with flex-direction: column, which property centres items horizontally?', options: ['justify-content', 'flex-wrap', 'align-items', 'text-align'], answer: 2, explanation: 'With a column direction the cross axis is horizontal, and align-items controls the cross axis.' },

  // Node.js
  { id: 'node-1', skill: 'Node.js', difficulty: 1, prompt: 'Which command installs the dependencies listed in package.json?', options: ['npm install', 'node install', 'npm start', 'npm build'], answer: 0, explanation: 'npm install reads package.json and downloads everything into node_modules.' },
  { id: 'node-2', skill: 'Node.js', difficulty: 2, prompt: 'In what order are the letters printed?', code: "console.log('A')\nsetTimeout(() => console.log('B'), 0)\nPromise.resolve().then(() => console.log('C'))\nconsole.log('D')", options: ['A B C D', 'A D B C', 'A D C B', 'A C D B'], answer: 2, explanation: 'Synchronous code runs first (A, D), then microtasks like promises (C), then timers (B).' },
  { id: 'node-3', skill: 'Node.js', difficulty: 3, prompt: 'In Express middleware, what does calling next() do?', options: ['Sends the response to the client', 'Restarts the request', 'Ends the Node process', 'Passes control to the next middleware or route handler'], answer: 3, explanation: 'Without next() (or sending a response) the request just hangs.' },

  // SQL
  { id: 'sql-1', skill: 'SQL', difficulty: 1, prompt: 'Which clause filters rows in a SELECT query?', options: ['WHERE', 'ORDER BY', 'GROUP BY', 'LIMIT'], answer: 0, explanation: 'WHERE keeps only rows that match a condition.' },
  { id: 'sql-2', skill: 'SQL', difficulty: 2, prompt: 'How is HAVING different from WHERE?', options: ['They are interchangeable', 'HAVING is faster', 'HAVING filters groups after GROUP BY; WHERE filters rows before grouping', 'WHERE only works with numbers'], answer: 2, explanation: 'Use HAVING for conditions on aggregates, e.g. HAVING COUNT(*) > 5.' },
  { id: 'sql-3', skill: 'SQL', difficulty: 3, prompt: 'students has 5 rows. marks has one row each for 3 of those students. What does this return?', code: 'SELECT COUNT(*)\nFROM students s\nLEFT JOIN marks m ON s.id = m.student_id;', options: ['3', '5', '8', '15'], answer: 1, explanation: 'A LEFT JOIN keeps every student; the 2 without marks appear once with NULLs, giving 5 rows.' },

  // Machine Learning
  { id: 'ml-1', skill: 'Machine Learning', difficulty: 1, prompt: 'Training a model on examples that already have correct labels is called…', options: ['Unsupervised learning', 'Reinforcement learning', 'Supervised learning', 'Clustering'], answer: 2, explanation: 'Supervised learning learns a mapping from inputs to known labels.' },
  { id: 'ml-2', skill: 'Machine Learning', difficulty: 2, prompt: 'A model scores 99% on training data but 60% on test data. What is most likely happening?', options: ['Underfitting', 'Overfitting', 'The test set is too large', 'The model is ready to deploy'], answer: 1, explanation: 'A big train/test gap means the model memorised the training data. Try regularisation, more data or a simpler model.' },
  { id: 'ml-3', skill: 'Machine Learning', difficulty: 3, prompt: 'A disease affects 1% of patients. A model that always predicts "healthy" is 99% accurate. Which metric exposes the problem?', options: ['Overall accuracy', 'Training loss', 'R² score', 'Recall on the disease class'], answer: 3, explanation: 'Recall on the positive class is 0% — the model never finds a sick patient. Imbalanced data needs class-aware metrics.' },

  // Data analysis
  { id: 'data-1', skill: 'Data analysis', difficulty: 1, prompt: 'What is the mean of 2, 4, 4 and 10?', options: ['4', '5', '10', '20'], answer: 1, explanation: '(2 + 4 + 4 + 10) / 4 = 5. The median would be 4.' },
  { id: 'data-2', skill: 'Data analysis', difficulty: 2, prompt: 'A salary dataset has a few extremely high values. Which statistic best represents a typical salary?', options: ['Mean', 'Maximum', 'Median', 'Range'], answer: 2, explanation: 'The median is resistant to outliers; the mean gets pulled upwards.' },
  { id: 'data-3', skill: 'Data analysis', difficulty: 3, prompt: 'What does this pandas code return?', code: "df.groupby('dept')['salary'].mean()", options: ['The average salary for each department', 'The overall average salary', 'The number of rows per department', 'Salaries sorted by department'], answer: 0, explanation: 'groupby splits rows by department, then mean() aggregates salary within each group.' },

  // UI / UX
  { id: 'ux-1', skill: 'UI / UX', difficulty: 1, prompt: 'What is the minimum WCAG AA contrast ratio for normal body text?', options: ['2:1', '3:1', '4.5:1', '7:1'], answer: 2, explanation: '4.5:1 for normal text; 3:1 is allowed for large text. 7:1 is the stricter AAA level.' },
  { id: 'ux-2', skill: 'UI / UX', difficulty: 2, prompt: 'What is the main purpose of usability testing?', options: ['Watching real users attempt tasks to find where they struggle', 'Checking that the code has no bugs', 'Measuring page load speed', 'Asking users which colours they like'], answer: 0, explanation: 'Observing behaviour reveals problems that opinions and code reviews miss.' },
  { id: 'ux-3', skill: 'UI / UX', difficulty: 3, prompt: "What does Fitts's law describe?", options: ['Users scan pages in an F-shaped pattern', 'Time to hit a target depends on its size and distance', 'Decision time grows with the number of choices', 'People remember about 7 items at once'], answer: 1, explanation: 'Bigger, closer targets are faster to hit — why primary buttons should be large. Decision time vs choices is Hick\'s law.' },

  // Git
  { id: 'git-1', skill: 'Git', difficulty: 1, prompt: 'Which command saves your staged changes as a new snapshot?', options: ['git push', 'git add', 'git commit', 'git stash'], answer: 2, explanation: 'git add stages changes, git commit records them, git push uploads commits.' },
  { id: 'git-2', skill: 'Git', difficulty: 2, prompt: 'What does git pull do?', options: ['Uploads your commits to the remote', 'Fetches remote changes and merges them into your branch', 'Creates a new branch', 'Discards your local changes'], answer: 1, explanation: 'git pull is git fetch followed by git merge (or rebase, if configured).' },
  { id: 'git-3', skill: 'Git', difficulty: 3, prompt: "You committed by mistake and haven't pushed. How do you undo the commit but keep your changes?", options: ['git reset --soft HEAD~1', 'git reset --hard HEAD~1', 'git revert HEAD', 'git clean -fd'], answer: 0, explanation: '--soft moves the branch back one commit and keeps changes staged. --hard would delete them.' },

  // Arduino / IoT
  { id: 'iot-1', skill: 'Arduino / IoT', difficulty: 1, prompt: 'In an Arduino sketch, which function runs over and over?', options: ['setup()', 'loop()', 'main()', 'repeat()'], answer: 1, explanation: 'setup() runs once at power-on; loop() then repeats forever.' },
  { id: 'iot-2', skill: 'Arduino / IoT', difficulty: 2, prompt: 'A push-button wired with no resistor gives random readings. What is the simplest fix?', options: ['Use analogRead() instead', 'Add delay(1000)', 'Call Serial.begin()', 'Use pinMode(pin, INPUT_PULLUP)'], answer: 3, explanation: 'An unconnected input "floats". The internal pull-up resistor holds it HIGH until the button pulls it LOW.' },
  { id: 'iot-3', skill: 'Arduino / IoT', difficulty: 3, prompt: 'Why is MQTT widely used in IoT projects?', options: ['It is the only protocol ESP32 supports', 'It encrypts data automatically', 'It is a lightweight publish/subscribe protocol suited to low-power, unreliable networks', 'It replaces Wi-Fi'], answer: 2, explanation: 'Small packets and a broker-based pub/sub model suit constrained devices. Encryption needs TLS on top.' },
  // ── Skills students often add through "Other" ──
  // Flutter
  { id: 'fl-1', skill: 'Flutter', difficulty: 1, prompt: 'In Flutter, what is almost everything on the screen built from?', options: ['Widgets', 'Activities', 'XML layout files', 'HTML tags'], answer: 0, explanation: 'Text, buttons, padding and whole screens are all widgets, nested inside each other.' },
  { id: 'fl-2', skill: 'Flutter', difficulty: 2, prompt: 'What is the difference between a StatelessWidget and a StatefulWidget?', options: ['A StatefulWidget can hold data that changes and rebuild itself', 'A StatelessWidget cannot have child widgets', 'A StatefulWidget only works on Android', 'There is no difference in behaviour'], answer: 0, explanation: 'A StatefulWidget keeps state and calls setState to rebuild when it changes. A StatelessWidget is drawn only from the values it is given.' },
  { id: 'fl-3', skill: 'Flutter', difficulty: 3, prompt: 'A screen must show data that arrives later from a network call. Which widget is designed for this?', options: ['FutureBuilder', 'Container', 'Scaffold', 'Expanded'], answer: 0, explanation: 'FutureBuilder rebuilds as the future moves from waiting to done, so you can show a spinner, the data, or an error.' },
  // MongoDB
  { id: 'mg-1', skill: 'MongoDB', difficulty: 1, prompt: 'How does MongoDB store data?', options: ['As JSON-like documents grouped into collections', 'As rows in tables with fixed columns', 'As plain text files', 'As spreadsheets'], answer: 0, explanation: 'A collection holds documents, and each document is a set of fields and values, much like a JSON object.' },
  { id: 'mg-2', skill: 'MongoDB', difficulty: 2, prompt: 'Which query finds users older than 18?', options: ['db.users.find({ age: { $gt: 18 } })', 'db.users.find(age > 18)', 'SELECT * FROM users WHERE age > 18', 'db.users.get({ age: 18 })'], answer: 0, explanation: 'Conditions go inside the filter object, and $gt means "greater than".' },
  { id: 'mg-3', skill: 'MongoDB', difficulty: 3, prompt: 'When is it better to embed related data inside a document than to keep it in another collection?', options: ['When the data is small and always read together with its parent', 'When the related data grows without limit', 'When many different documents share the same data', 'Never; data should always be referenced'], answer: 0, explanation: 'Embedding gives one fast read. Large, growing or shared data is better in its own collection and referenced by id.' },
  // Django
  { id: 'dj-1', skill: 'Django', difficulty: 1, prompt: 'What does Django\'s ORM let you do?', options: ['Work with database tables using Python classes instead of writing SQL', 'Design web pages by dragging and dropping', 'Run JavaScript on the server', 'Deploy the site automatically'], answer: 0, explanation: 'Each model class maps to a table, and you query it with Python, such as Book.objects.filter(...).' },
  { id: 'dj-2', skill: 'Django', difficulty: 2, prompt: 'You changed a model. Which commands update the database to match?', options: ['makemigrations, then migrate', 'runserver, then collectstatic', 'startapp, then migrate', 'migrate, then makemigrations'], answer: 0, explanation: 'makemigrations writes the change as a migration file; migrate applies it to the database.' },
  { id: 'dj-3', skill: 'Django', difficulty: 3, prompt: 'A page lists 100 books and each book\'s author, and it runs 101 queries. What fixes it?', options: ['Use select_related(\'author\') so the authors load in the same query', 'Add more memory to the server', 'Call .all() twice', 'Turn DEBUG off'], answer: 0, explanation: 'This is the N+1 problem. select_related joins the related table, so one query fetches the books and their authors.' },
  // Flask
  { id: 'fk-1', skill: 'Flask', difficulty: 1, prompt: 'What does this line do?', code: '@app.route(\'/books\')', options: ['Connects the /books address to the function below it', 'Creates a database table called books', 'Imports a module named books', 'Starts the server'], answer: 0, explanation: 'The decorator tells Flask to run the next function when someone visits /books.' },
  { id: 'fk-2', skill: 'Flask', difficulty: 2, prompt: 'How do you read JSON sent in the body of a POST request?', options: ['request.get_json()', 'request.args', 'request.cookies', 'flask.read()'], answer: 0, explanation: 'request.get_json() parses the JSON body. request.args holds the values after the ? in the URL.' },
  { id: 'fk-3', skill: 'Flask', difficulty: 3, prompt: 'Why should a Flask app not go live with app.run(debug=True)?', options: ['Debug mode exposes a debugger that can run code on the server', 'It makes the site load more slowly for users', 'It disables all the routes', 'It deletes the database on restart'], answer: 0, explanation: 'The debug page lets anyone who triggers an error run Python on your server. Use a production server with debug off.' },
  // Docker
  { id: 'dk-1', skill: 'Docker', difficulty: 1, prompt: 'What is a Docker image?', options: ['A packaged template with an app and everything it needs to run', 'A screenshot of a running program', 'A virtual machine with its own hardware', 'A backup of a database'], answer: 0, explanation: 'An image is the template; a container is a running copy made from it.' },
  { id: 'dk-2', skill: 'Docker', difficulty: 2, prompt: 'What does the -p part of this command do?', code: 'docker run -p 8080:80 nginx', options: ['Sends port 8080 on your computer to port 80 inside the container', 'Limits the container to 8080 MB of memory', 'Runs 80 copies of the container', 'Sets the container password'], answer: 0, explanation: 'The format is host:container, so opening localhost:8080 reaches the web server on port 80 in the container.' },
  { id: 'dk-3', skill: 'Docker', difficulty: 3, prompt: 'In a Dockerfile, why copy package.json and install dependencies before copying the rest of the code?', options: ['So the install step is reused from cache when only your code changes', 'Because Docker cannot copy more than one file at a time', 'To make the final image smaller', 'Because the code must be compiled first'], answer: 0, explanation: 'Each step is cached as a layer. If package.json has not changed, Docker skips the slow install and rebuilds only the later steps.' },
  // Figma
  { id: 'fg-1', skill: 'Figma', difficulty: 1, prompt: 'What is a Frame used for in Figma?', options: ['A container for a screen or section that holds other layers', 'A tool for drawing straight lines', 'A way to export images', 'A comment left for teammates'], answer: 0, explanation: 'A frame is like an artboard: you place a whole screen, or a part of one, inside it.' },
  { id: 'fg-2', skill: 'Figma', difficulty: 2, prompt: 'What is the benefit of turning a button into a Component?', options: ['Editing the main component updates every copy of it', 'It makes the file load faster', 'It turns the button into working code', 'It locks the button so nobody can change it'], answer: 0, explanation: 'Copies of a component are instances. Change the main component once and all instances follow.' },
  { id: 'fg-3', skill: 'Figma', difficulty: 3, prompt: 'What does Auto Layout do?', options: ['Resizes a frame and spaces its contents automatically as they change', 'Arranges every page of the file in a grid', 'Picks colours that match automatically', 'Generates a mobile version of a design'], answer: 0, explanation: 'With Auto Layout a button grows with its label and a list keeps even spacing when items are added or removed.' },
  // TypeScript
  { id: 'tsx-1', skill: 'TypeScript', difficulty: 1, prompt: 'What does TypeScript add to JavaScript?', options: ['Types that are checked before the code runs', 'A faster browser engine', 'A built-in database', 'Automatic page styling'], answer: 0, explanation: 'TypeScript checks that values have the expected types while you write, then compiles to plain JavaScript.' },
  { id: 'tsx-2', skill: 'TypeScript', difficulty: 2, prompt: 'What does the ? mean here?', code: 'function greet(name?: string) { ... }', options: ['name is optional and may be undefined', 'name must be a question', 'name can never be empty', 'name is a private value'], answer: 0, explanation: 'An optional parameter can be left out, so inside the function its type is string | undefined.' },
  { id: 'tsx-3', skill: 'TypeScript', difficulty: 3, prompt: 'What is the difference between the types any and unknown?', options: ['unknown must be checked before you use it; any turns checking off', 'any is for numbers and unknown is for text', 'unknown is faster when the code runs', 'They are exactly the same'], answer: 0, explanation: 'Both accept every value, but unknown forces you to narrow the type first, so mistakes are still caught.' },
  // PHP
  { id: 'php-1', skill: 'PHP', difficulty: 1, prompt: 'How does every variable name start in PHP?', options: ['With a $ sign', 'With the word var', 'With an @ sign', 'With a capital letter'], answer: 0, explanation: 'PHP variables are written like $name and $total.' },
  { id: 'php-2', skill: 'PHP', difficulty: 2, prompt: 'What is the safe way to put user input into an SQL query?', options: ['A prepared statement with bound parameters', 'Joining the input into the query string', 'Wrapping the input in quotes', 'Converting the input to upper case'], answer: 0, explanation: 'Prepared statements keep the input separate from the SQL, which prevents SQL injection.' },
  { id: 'php-3', skill: 'PHP', difficulty: 3, prompt: 'What do these two comparisons give?', code: '"5" == 5\n"5" === 5', options: ['true, then false', 'false, then true', 'true, then true', 'false, then false'], answer: 0, explanation: '== compares after converting types, so "5" equals 5. === also compares the type, and a string is not a number.' },
  // Kotlin
  { id: 'kt-1', skill: 'Kotlin', difficulty: 1, prompt: 'What is the difference between val and var?', options: ['val cannot be reassigned; var can', 'val is for numbers and var is for text', 'var is faster than val', 'There is no difference'], answer: 0, explanation: 'Use val for a value that is set once and var for one that changes.' },
  { id: 'kt-2', skill: 'Kotlin', difficulty: 2, prompt: 'What does the ? mean in the type String?', options: ['The value may be null', 'The value is optional text input', 'The value is private', 'The value is a question'], answer: 0, explanation: 'Kotlin types cannot hold null unless marked with ?. This is how it prevents many null errors.' },
  { id: 'kt-3', skill: 'Kotlin', difficulty: 3, prompt: 'What does this give when name is null?', code: 'name?.length ?: 0', options: ['0', 'null', 'An error', '-1'], answer: 0, explanation: '?. returns null instead of crashing, and ?: supplies the value after it when the left side is null.' },
  // Firebase
  { id: 'fb-1', skill: 'Firebase', difficulty: 1, prompt: 'What does Firebase Authentication give you?', options: ['Ready-made sign-in, such as email and Google, without building it yourself', 'A place to store images', 'A tool for designing screens', 'Automatic testing of your app'], answer: 0, explanation: 'It handles accounts, passwords and sign-in providers, so you do not write that code or store passwords.' },
  { id: 'fb-2', skill: 'Firebase', difficulty: 2, prompt: 'How is data organised in Cloud Firestore?', options: ['Collections that contain documents', 'Tables with rows and columns', 'Folders of text files', 'One large spreadsheet'], answer: 0, explanation: 'A collection such as users holds documents, and each document holds fields and can have its own sub-collections.' },
  { id: 'fb-3', skill: 'Firebase', difficulty: 3, prompt: 'Your Firestore rules allow all reads and writes. What is the risk?', options: ['Anyone who has your app can read or change all of the data', 'The app will run more slowly', 'Sign-in will stop working', 'The data will be deleted after 30 days'], answer: 0, explanation: 'The database is reachable from any device with your project settings. Security rules must limit each user to their own data.' },
  // Excel
  { id: 'xl-1', skill: 'Excel', difficulty: 1, prompt: 'What does this formula do?', code: '=SUM(A1:A10)', options: ['Adds the values in cells A1 to A10', 'Counts how many cells are filled', 'Finds the largest value', 'Multiplies A1 by A10'], answer: 0, explanation: 'SUM adds every number in the range, and A1:A10 means all cells from A1 down to A10.' },
  { id: 'xl-2', skill: 'Excel', difficulty: 2, prompt: 'Which function finds a value in a table and returns a related value from another column?', options: ['VLOOKUP', 'COUNT', 'ROUND', 'CONCAT'], answer: 0, explanation: 'VLOOKUP (or the newer XLOOKUP) looks for a value in one column and returns the matching value from another.' },
  { id: 'xl-3', skill: 'Excel', difficulty: 3, prompt: 'What is a PivotTable best for?', options: ['Summarising a large table by category without writing formulas', 'Drawing shapes and diagrams', 'Protecting a sheet with a password', 'Checking spelling'], answer: 0, explanation: 'A PivotTable groups rows by any column and totals or counts them, and you can rearrange it by dragging fields.' },
  // Linux
  { id: 'lx-1', skill: 'Linux', difficulty: 1, prompt: 'What does the ls command do?', options: ['Lists the files in the current folder', 'Deletes a file', 'Shows the logged-in user', 'Shuts the computer down'], answer: 0, explanation: 'ls lists files and folders. ls -l adds details such as size and permissions.' },
  { id: 'lx-2', skill: 'Linux', difficulty: 2, prompt: 'What does this command do?', code: 'chmod +x script.sh', options: ['Makes the file runnable as a program', 'Deletes the file', 'Renames the file', 'Opens the file in an editor'], answer: 0, explanation: 'chmod changes permissions, and +x adds permission to execute, so ./script.sh can run.' },
  { id: 'lx-3', skill: 'Linux', difficulty: 3, prompt: 'What does this command do?', code: 'grep -r "error" logs/', options: ['Searches every file under logs/ for lines containing "error"', 'Deletes all files named error in logs/', 'Renames the logs folder to error', 'Counts the files in logs/'], answer: 0, explanation: 'grep finds matching lines, and -r makes it look through the folder and everything inside it.' },
  // Angular
  { id: 'ng-1', skill: 'Angular', difficulty: 1, prompt: 'What is a component in Angular?', options: ['A class with a template that controls one part of the screen', 'A file that stores passwords', 'A database table', 'A command that starts the server'], answer: 0, explanation: 'Each component pairs a TypeScript class with an HTML template, and a page is built from many of them.' },
  { id: 'ng-2', skill: 'Angular', difficulty: 2, prompt: 'What does two-way binding with [(ngModel)] do?', options: ['Keeps a form field and a variable in sync in both directions', 'Sends the form to the server', 'Makes the field read-only', 'Loads the component only once'], answer: 0, explanation: 'Typing changes the variable, and changing the variable in code updates the field.' },
  { id: 'ng-3', skill: 'Angular', difficulty: 3, prompt: 'Several components need the same data from the server. Where should that code live?', options: ['In a service that is injected into each component', 'Copied into every component', 'In the HTML template', 'In the CSS file'], answer: 0, explanation: 'A service holds shared logic once, and dependency injection hands the same service to every component that asks for it.' },
  // Vue
  { id: 'vue-1', skill: 'Vue', difficulty: 1, prompt: 'What does v-if do?', options: ['Shows the element only when the condition is true', 'Repeats the element for each item in a list', 'Runs a function when the element is clicked', 'Adds a CSS class'], answer: 0, explanation: 'v-if adds or removes the element. v-for is the one that repeats, and v-on handles clicks.' },
  { id: 'vue-2', skill: 'Vue', difficulty: 2, prompt: 'What does v-model do on an input?', options: ['Links the input and a data value in both directions', 'Validates the input as an email', 'Hides the input', 'Submits the form'], answer: 0, explanation: 'The data value updates as the user types, and the input updates when the value changes in code.' },
  { id: 'vue-3', skill: 'Vue', difficulty: 3, prompt: 'What is the difference between a computed property and a method?', options: ['A computed property is cached until the data it uses changes; a method runs every time', 'A method is cached; a computed property runs every time', 'Computed properties cannot return values', 'There is no difference'], answer: 0, explanation: 'Caching makes computed properties cheaper when the same result is used in several places.' },
  // Next.js
  { id: 'nx-1', skill: 'Next.js', difficulty: 1, prompt: 'How do you add a new page in Next.js?', options: ['Add a file in the app or pages folder; its path becomes the address', 'Register the page in a routes database', 'Edit the web server config', 'Write a new HTML file by hand'], answer: 0, explanation: 'Routing follows the folder structure, so a file under app/about creates the /about page.' },
  { id: 'nx-2', skill: 'Next.js', difficulty: 2, prompt: 'What is the main benefit of rendering a page on the server?', options: ['The HTML arrives ready, so the page shows sooner and search engines can read it', 'The page needs no styling', 'The page can work without a server', 'JavaScript is no longer needed at all'], answer: 0, explanation: 'The browser gets finished HTML instead of an empty page that fills in later.' },
  { id: 'nx-3', skill: 'Next.js', difficulty: 3, prompt: 'In the App Router, what does "use client" at the top of a file do?', options: ['Marks the component to run in the browser, so it can use state and click handlers', 'Makes the page public', 'Turns off server rendering for the whole site', 'Sends the file to a mobile app'], answer: 0, explanation: 'Components are server components by default. Anything interactive needs "use client".' },
  // Express
  { id: 'ex-1', skill: 'Express', difficulty: 1, prompt: 'What does this line do?', code: "app.get('/users', handler)", options: ['Runs handler when a GET request arrives at /users', 'Creates a users table', 'Downloads a file named users', 'Starts the server on port users'], answer: 0, explanation: 'It registers a route: the method is GET, the path is /users, and handler builds the response.' },
  { id: 'ex-2', skill: 'Express', difficulty: 2, prompt: 'What is middleware in Express?', options: ['A function that runs on a request before the route handler', 'A type of database', 'The HTML sent to the browser', 'A tool for installing packages'], answer: 0, explanation: 'Middleware can read or change the request, end it early, or call next() to pass it on.' },
  { id: 'ex-3', skill: 'Express', difficulty: 3, prompt: 'Why must app.use(express.json()) come before your routes?', options: ['So the request body is parsed before a handler reads req.body', 'So the server starts faster', 'Because routes are sorted by name', 'It does not matter where it goes'], answer: 0, explanation: 'Middleware runs in the order it is added. If it comes later, req.body is still undefined in the handler.' },
  // Spring Boot
  { id: 'sb-1', skill: 'Spring Boot', difficulty: 1, prompt: 'What does @RestController do?', options: ['Marks a class whose methods handle web requests and return data', 'Creates a database table', 'Starts the application', 'Encrypts a password'], answer: 0, explanation: 'Methods in the class are mapped to addresses, and what they return is sent back, usually as JSON.' },
  { id: 'sb-2', skill: 'Spring Boot', difficulty: 2, prompt: 'What is dependency injection in Spring?', options: ['Spring creates the objects a class needs and hands them to it', 'Copying code from one class to another', 'Downloading libraries from the internet', 'Writing SQL inside Java'], answer: 0, explanation: 'A class declares what it needs, and Spring supplies it, which makes classes easier to test and swap.' },
  { id: 'sb-3', skill: 'Spring Boot', difficulty: 3, prompt: 'What does @Transactional on a service method do?', options: ['Makes all its database changes succeed together or undo together', 'Makes the method run faster', 'Runs the method on a schedule', 'Hides the method from other classes'], answer: 0, explanation: 'If an error happens part-way, the earlier changes are rolled back, so the data is never half updated.' },
  // C#
  { id: 'cs-1', skill: 'C#', difficulty: 1, prompt: 'Which keyword creates a new object from a class?', options: ['new', 'make', 'class', 'this'], answer: 0, explanation: 'For example: var student = new Student();' },
  { id: 'cs-2', skill: 'C#', difficulty: 2, prompt: 'What is the difference between a class and an interface?', options: ['An interface lists what methods must exist; a class provides the code', 'An interface is faster than a class', 'A class cannot have methods', 'They are the same thing'], answer: 0, explanation: 'An interface is a promise about what a type can do. Any class that implements it must supply those methods.' },
  { id: 'cs-3', skill: 'C#', difficulty: 3, prompt: 'What does await do inside an async method?', options: ['Pauses the method until the task finishes, without blocking the thread', 'Stops the whole program', 'Runs the task twice', 'Converts the result to text'], answer: 0, explanation: 'The thread is free to do other work while waiting, which keeps an app responsive.' },
  // Go
  { id: 'go-1', skill: 'Go', difficulty: 1, prompt: 'How do you declare and set a variable in one step inside a function?', options: ['x := 5', 'var x == 5', 'let x = 5', 'int x = 5;'], answer: 0, explanation: ':= declares the variable and works out its type from the value.' },
  { id: 'go-2', skill: 'Go', difficulty: 2, prompt: 'What is a goroutine?', options: ['A lightweight function running at the same time as others, started with go', 'A kind of loop', 'A package manager', 'A type of error'], answer: 0, explanation: 'Writing go before a function call runs it concurrently. Go programs can run thousands of them.' },
  { id: 'go-3', skill: 'Go', difficulty: 3, prompt: 'How does a Go function normally report that it failed?', options: ['It returns an error value that the caller checks', 'It throws an exception', 'It prints a message and exits', 'It returns -1'], answer: 0, explanation: 'The pattern is: result, err := doSomething(); if err != nil { ... }. Errors are ordinary values.' },
  // Swift
  { id: 'sw-1', skill: 'Swift', difficulty: 1, prompt: 'What is the difference between let and var?', options: ['let is a constant; var can be changed', 'var is a constant; let can be changed', 'let is only for numbers', 'There is no difference'], answer: 0, explanation: 'Use let unless the value really needs to change.' },
  { id: 'sw-2', skill: 'Swift', difficulty: 2, prompt: 'What is an optional, such as String?', options: ['A value that may be present or may be nil', 'A value that is always empty', 'A function with no arguments', 'A private variable'], answer: 0, explanation: 'Swift makes you handle the nil case before using an optional, which prevents many crashes.' },
  { id: 'sw-3', skill: 'Swift', difficulty: 3, prompt: 'What does this line do?', code: 'guard let name = name else { return }', options: ['Leaves the function if name is nil; otherwise name can be used safely below', 'Repeats until name has a value', 'Sets name to an empty string', 'Deletes the variable name'], answer: 0, explanation: 'guard handles the bad case first, so the rest of the function works with an unwrapped value.' },
  // React Native
  { id: 'rn-1', skill: 'React Native', difficulty: 1, prompt: 'Which component shows text on the screen?', options: ['<Text>', '<p>', '<div>', '<span>'], answer: 0, explanation: 'React Native uses its own components. Web tags such as <p> and <div> do not exist in it.' },
  { id: 'rn-2', skill: 'React Native', difficulty: 2, prompt: 'How are components arranged on the screen?', options: ['With Flexbox styles', 'With HTML tables', 'With absolute pixel positions only', 'With CSS files'], answer: 0, explanation: 'Layout uses Flexbox, written as style objects such as { flexDirection: "row" }.' },
  { id: 'rn-3', skill: 'React Native', difficulty: 3, prompt: 'Why use FlatList for a long list instead of mapping items inside a ScrollView?', options: ['FlatList only renders the rows near the screen, so it stays fast', 'ScrollView cannot scroll', 'FlatList sorts the items automatically', 'ScrollView cannot show text'], answer: 0, explanation: 'A ScrollView renders every item at once, which is slow and memory-hungry for hundreds of rows.' },
  // TensorFlow
  { id: 'tf-1', skill: 'TensorFlow', difficulty: 1, prompt: 'What is a tensor?', options: ['An array of numbers with one or more dimensions', 'A type of neural network', 'A training algorithm', 'A file format for images'], answer: 0, explanation: 'A number, a list, a table and a stack of images are all tensors of different dimensions.' },
  { id: 'tf-2', skill: 'TensorFlow', difficulty: 2, prompt: 'In Keras, what does model.fit() do?', options: ['Trains the model on the data', 'Saves the model to a file', 'Draws a chart of the model', 'Deletes old results'], answer: 0, explanation: 'fit runs the training loop: it shows the data to the model and adjusts the weights.' },
  { id: 'tf-3', skill: 'TensorFlow', difficulty: 3, prompt: 'Training accuracy keeps rising while validation accuracy falls. What is happening?', options: ['The model is overfitting', 'The model is too small', 'The learning rate is zero', 'The data is too clean'], answer: 0, explanation: 'It is memorising the training data. More data, dropout or stopping early are common fixes.' },
  // PyTorch
  { id: 'pt-1', skill: 'PyTorch', difficulty: 1, prompt: 'What does this create?', code: 'torch.tensor([1, 2, 3])', options: ['A tensor holding the numbers 1, 2 and 3', 'A neural network with 3 layers', 'A text file', 'A random number'], answer: 0, explanation: 'A tensor is PyTorch\'s array type, and it can run on a GPU.' },
  { id: 'pt-2', skill: 'PyTorch', difficulty: 2, prompt: 'What does loss.backward() do?', options: ['Works out how each weight should change to reduce the loss', 'Undoes the last training step', 'Prints the loss', 'Reverses the order of the data'], answer: 0, explanation: 'It computes the gradients. optimizer.step() then uses them to update the weights.' },
  { id: 'pt-3', skill: 'PyTorch', difficulty: 3, prompt: 'Why call optimizer.zero_grad() in every training step?', options: ['Gradients add up by default, so old ones must be cleared', 'To reset the model weights to zero', 'To free the dataset from memory', 'To set the loss to zero'], answer: 0, explanation: 'Without it, each step would mix in the gradients from all earlier steps.' },
  // pandas
  { id: 'pd-1', skill: 'pandas', difficulty: 1, prompt: 'What is a DataFrame?', options: ['A table with rows and named columns', 'A single number', 'A type of chart', 'A database server'], answer: 0, explanation: 'It is like a spreadsheet you control with code.' },
  { id: 'pd-2', skill: 'pandas', difficulty: 2, prompt: 'What does this return?', code: "df[df['age'] > 18]", options: ['Only the rows where age is above 18', 'The age column only', 'The number 18', 'The first 18 rows'], answer: 0, explanation: 'The condition makes a True/False value per row, and only the True rows are kept.' },
  { id: 'pd-3', skill: 'pandas', difficulty: 3, prompt: 'What does this give?', code: "df.groupby('city')['sales'].sum()", options: ['The total sales for each city', 'The city with the most sales', 'The number of cities', 'All sales sorted by city'], answer: 0, explanation: 'groupby splits the rows by city, then sum adds the sales within each group.' },
  // NumPy
  { id: 'np-1', skill: 'NumPy', difficulty: 1, prompt: 'What does this give?', code: 'np.array([1, 2, 3]) * 2', options: ['[2 4 6]', '[1 2 3 1 2 3]', '6', 'An error'], answer: 0, explanation: 'Arithmetic on a NumPy array applies to every element. A plain Python list would be repeated instead.' },
  { id: 'np-2', skill: 'NumPy', difficulty: 2, prompt: 'What does arr.shape tell you?', options: ['The size of the array along each dimension', 'The type of the numbers', 'The largest value', 'Where the array is stored'], answer: 0, explanation: 'A shape of (3, 4) means 3 rows and 4 columns.' },
  { id: 'np-3', skill: 'NumPy', difficulty: 3, prompt: 'What is broadcasting?', options: ['NumPy stretching a smaller array to match a larger one in arithmetic', 'Sending an array over a network', 'Printing an array', 'Sorting an array in place'], answer: 0, explanation: 'It lets you add a row to every row of a table, for example, without writing a loop.' },
  // OpenCV
  { id: 'cv-1', skill: 'OpenCV', difficulty: 1, prompt: 'What does this do?', code: "cv2.imread('photo.jpg')", options: ['Loads the image from the file into memory', 'Shows the image in a window', 'Deletes the image', 'Takes a photo with the camera'], answer: 0, explanation: 'imread reads a file and returns it as an array of pixel values. imshow is the one that displays.' },
  { id: 'cv-2', skill: 'OpenCV', difficulty: 2, prompt: 'In what colour order does OpenCV store images by default?', options: ['BGR (blue, green, red)', 'RGB (red, green, blue)', 'CMYK', 'Grayscale'], answer: 0, explanation: 'Colours look wrong in other libraries until you convert with cv2.cvtColor(img, cv2.COLOR_BGR2RGB).' },
  { id: 'cv-3', skill: 'OpenCV', difficulty: 3, prompt: 'Why is an image often converted to grayscale before detection?', options: ['One channel is faster to process, and many methods only need brightness', 'Grayscale images are larger', 'Colour images cannot be loaded', 'It makes the image sharper'], answer: 0, explanation: 'Edges and shapes show up in brightness alone, so dropping colour cuts the work to a third.' },
  // MySQL
  { id: 'my-1', skill: 'MySQL', difficulty: 1, prompt: 'Which statement reads rows from a table?', options: ['SELECT', 'INSERT', 'DROP', 'ALTER'], answer: 0, explanation: 'SELECT reads, INSERT adds, ALTER changes the table, and DROP deletes it.' },
  { id: 'my-2', skill: 'MySQL', difficulty: 2, prompt: 'What does a PRIMARY KEY do?', options: ['Uniquely identifies each row in the table', 'Encrypts the table', 'Sorts the table by name', 'Limits the table to one row'], answer: 0, explanation: 'No two rows can share it, and other tables use it to point at a row.' },
  { id: 'my-3', skill: 'MySQL', difficulty: 3, prompt: 'A query that filters by email is slow on a large table. What usually fixes it?', options: ['Adding an index on the email column', 'Adding more rows', 'Renaming the column', 'Using SELECT * instead'], answer: 0, explanation: 'Without an index the database reads every row. With one it can jump straight to the match.' },
  // PostgreSQL
  { id: 'pg-1', skill: 'PostgreSQL', difficulty: 1, prompt: 'Which statement adds a new row to a table?', options: ['INSERT INTO', 'SELECT FROM', 'CREATE TABLE', 'GROUP BY'], answer: 0, explanation: 'For example: INSERT INTO books (title) VALUES (\'Maths\');' },
  { id: 'pg-2', skill: 'PostgreSQL', difficulty: 2, prompt: 'What does a JOIN do?', options: ['Combines rows from two tables that match on a column', 'Deletes duplicate rows', 'Copies a table', 'Sorts the results'], answer: 0, explanation: 'Joining loans to books on book_id shows each loan together with its book\'s details.' },
  { id: 'pg-3', skill: 'PostgreSQL', difficulty: 3, prompt: 'What is a transaction (BEGIN ... COMMIT) for?', options: ['Grouping changes so that all of them happen or none do', 'Making queries run in parallel', 'Backing up the database', 'Creating a new user'], answer: 0, explanation: 'If something fails before COMMIT, ROLLBACK undoes everything, so the data is never left half changed.' },
  // AWS
  { id: 'aws-1', skill: 'AWS', difficulty: 1, prompt: 'What is Amazon S3 used for?', options: ['Storing files', 'Running virtual servers', 'Sending emails', 'Registering domain names'], answer: 0, explanation: 'S3 stores files (called objects) in buckets, such as images, backups and static websites.' },
  { id: 'aws-2', skill: 'AWS', difficulty: 2, prompt: 'What is EC2?', options: ['Virtual servers that you rent', 'A database service', 'A file storage service', 'A code editor'], answer: 0, explanation: 'An EC2 instance is a computer in the cloud that you can install software on.' },
  { id: 'aws-3', skill: 'AWS', difficulty: 3, prompt: 'Why give an application an IAM role instead of putting access keys in its code?', options: ['Keys in code leak easily; a role gives temporary, limited permissions', 'Roles make the application faster', 'Access keys cost money', 'Roles are required to use S3'], answer: 0, explanation: 'Keys pushed to a repository are found and abused within minutes. A role has no long-lived secret to leak.' },
  // Kubernetes
  { id: 'k8-1', skill: 'Kubernetes', difficulty: 1, prompt: 'What is a pod?', options: ['The smallest unit: one or more containers running together', 'A physical server', 'A configuration file', 'A user account'], answer: 0, explanation: 'Kubernetes runs and schedules pods, not individual containers.' },
  { id: 'k8-2', skill: 'Kubernetes', difficulty: 2, prompt: 'What does a Deployment do?', options: ['Keeps the chosen number of pod copies running and rolls out updates', 'Stores passwords', 'Connects two clusters', 'Builds a container image'], answer: 0, explanation: 'If a pod dies, the Deployment starts a replacement. It also replaces pods gradually during an update.' },
  { id: 'k8-3', skill: 'Kubernetes', difficulty: 3, prompt: 'What is a Service for?', options: ['A stable address for reaching a group of pods, even as they are replaced', 'Storing files permanently', 'Limiting how much memory a pod uses', 'Scheduling tasks at fixed times'], answer: 0, explanation: 'Pods come and go with new addresses. A Service gives one fixed name and spreads requests across them.' },
  // GraphQL
  { id: 'gq-1', skill: 'GraphQL', difficulty: 1, prompt: 'How does GraphQL differ from a typical REST API?', options: ['The client asks for exactly the fields it wants, from one address', 'It only works with images', 'It needs no server', 'It cannot change data'], answer: 0, explanation: 'One query can fetch a user and their posts with just the fields named, instead of several fixed endpoints.' },
  { id: 'gq-2', skill: 'GraphQL', difficulty: 2, prompt: 'What is a mutation?', options: ['A request that changes data', 'A request that only reads data', 'An error message', 'A type of database'], answer: 0, explanation: 'Queries read; mutations create, update or delete.' },
  { id: 'gq-3', skill: 'GraphQL', difficulty: 3, prompt: 'A query for 50 posts runs 50 extra database queries to get each author. What is the usual fix?', options: ['Batch the lookups, for example with DataLoader', 'Ask for fewer fields', 'Increase the server timeout', 'Use a mutation instead'], answer: 0, explanation: 'This is the N+1 problem. Batching collects the author ids and fetches them all in one query.' },
  // Tailwind CSS
  { id: 'tw-1', skill: 'Tailwind CSS', difficulty: 1, prompt: 'What does the class p-4 do?', options: ['Adds padding on all sides', 'Makes the text a paragraph', 'Sets the width to 4 pixels', 'Hides the element'], answer: 0, explanation: 'p is padding and 4 is a step on the spacing scale (1rem by default).' },
  { id: 'tw-2', skill: 'Tailwind CSS', difficulty: 2, prompt: 'What does md:flex mean?', options: ['Use flex layout from medium screen widths upwards', 'Use flex layout only on mobile', 'Make the element medium sized', 'Add a medium margin'], answer: 0, explanation: 'A prefix such as md: applies the class from that breakpoint up, which is how responsive layouts are written.' },
  { id: 'tw-3', skill: 'Tailwind CSS', difficulty: 3, prompt: 'Tailwind has thousands of classes. Why is the final CSS file still small?', options: ['Only the classes found in your files are included in the build', 'The classes are loaded from the internet', 'The browser deletes unused CSS', 'Tailwind does not produce any CSS'], answer: 0, explanation: 'The build scans your source for class names and generates CSS for just those.' },
  // Bootstrap
  { id: 'bs-1', skill: 'Bootstrap', difficulty: 1, prompt: 'How many columns does the Bootstrap grid have?', options: ['12', '10', '16', '100'], answer: 0, explanation: 'A row is split into 12 units, so col-6 is half and col-4 is a third.' },
  { id: 'bs-2', skill: 'Bootstrap', difficulty: 2, prompt: 'What does the class col-md-6 do?', options: ['Makes the column half width on medium screens and larger', 'Makes the column 6 pixels wide', 'Shows 6 columns', 'Hides the column on medium screens'], answer: 0, explanation: 'Below the medium breakpoint the column goes full width, which stacks the layout on phones.' },
  { id: 'bs-3', skill: 'Bootstrap', difficulty: 3, prompt: 'What do the classes d-none d-md-block do together?', options: ['Hide the element on small screens and show it from medium up', 'Show the element only on small screens', 'Hide the element everywhere', 'Make the element a block on all screens'], answer: 0, explanation: 'd-none hides it, and d-md-block overrides that from the medium breakpoint upwards.' },
  // Power BI
  { id: 'pbi-1', skill: 'Power BI', difficulty: 1, prompt: 'What is Power BI mainly used for?', options: ['Building interactive reports and dashboards from data', 'Writing documents', 'Editing photos', 'Sending emails'], answer: 0, explanation: 'It connects to data sources and turns them into charts that people can filter and explore.' },
  { id: 'pbi-2', skill: 'Power BI', difficulty: 2, prompt: 'What is DAX?', options: ['The formula language for calculations in Power BI', 'A chart type', 'A file format for images', 'A database server'], answer: 0, explanation: 'DAX is used to write measures such as total sales or year-on-year growth.' },
  { id: 'pbi-3', skill: 'Power BI', difficulty: 3, prompt: 'What is the difference between a measure and a calculated column?', options: ['A measure is worked out when used, for the current filters; a column is stored for every row', 'A measure is stored for every row; a column is worked out when used', 'Measures can only count rows', 'There is no difference'], answer: 0, explanation: 'Measures react to slicers and filters. Calculated columns are fixed values that take up space in the model.' },
  // R
  { id: 'r-1', skill: 'R', difficulty: 1, prompt: 'How do you create a vector holding 1, 2 and 3?', options: ['c(1, 2, 3)', '[1, 2, 3]', 'vector 1 2 3', 'list{1, 2, 3}'], answer: 0, explanation: 'c() combines values into a vector, the basic data structure in R.' },
  { id: 'r-2', skill: 'R', difficulty: 2, prompt: 'Which package is most used for building charts layer by layer?', options: ['ggplot2', 'dplyr', 'shiny', 'stringr'], answer: 0, explanation: 'ggplot2 builds a chart from data, a mapping and layers such as geom_point().' },
  { id: 'r-3', skill: 'R', difficulty: 3, prompt: 'What does this do?', code: 'df %>% filter(age > 18) %>% summarise(mean(score))', options: ['Keeps rows with age above 18, then gives their average score', 'Sorts by age and shows the top 18', 'Adds a new column called score', 'Deletes rows with age above 18'], answer: 0, explanation: 'The pipe passes the result of each step to the next: first filter the rows, then summarise them.' },
  // Unity
  { id: 'un-1', skill: 'Unity', difficulty: 1, prompt: 'What is a GameObject?', options: ['The basic object in a scene, which holds components', 'A script file', 'A sound effect', 'A build setting'], answer: 0, explanation: 'Characters, lights and cameras are all GameObjects. Components give them behaviour.' },
  { id: 'un-2', skill: 'Unity', difficulty: 2, prompt: 'Which method runs once every frame?', options: ['Update()', 'Start()', 'Awake()', 'OnDestroy()'], answer: 0, explanation: 'Start and Awake run once at the beginning. Update runs every frame while the object is active.' },
  { id: 'un-3', skill: 'Unity', difficulty: 3, prompt: 'Why multiply movement by Time.deltaTime?', options: ['So the object moves at the same speed whatever the frame rate', 'To make the object move faster', 'To pause the game', 'To save memory'], answer: 0, explanation: 'deltaTime is the time since the last frame, so speed becomes units per second instead of units per frame.' },
  // Blender
  { id: 'bl-1', skill: 'Blender', difficulty: 1, prompt: 'What are the three basic parts of a mesh?', options: ['Vertices, edges and faces', 'Pixels, layers and masks', 'Frames, clips and tracks', 'Bones, joints and skins'], answer: 0, explanation: 'Vertices are points, edges join two vertices, and faces fill the space between edges.' },
  { id: 'bl-2', skill: 'Blender', difficulty: 2, prompt: 'What does the Extrude tool do?', options: ['Pulls new geometry out from the selected faces or edges', 'Deletes the selected faces', 'Smooths the whole object', 'Changes the object\'s colour'], answer: 0, explanation: 'Extruding a face of a cube pulls out a new block, which is how most shapes are built up.' },
  { id: 'bl-3', skill: 'Blender', difficulty: 3, prompt: 'Why use a modifier, such as Subdivision Surface, instead of editing the mesh directly?', options: ['It changes the object without altering the original mesh, so it can be adjusted or removed', 'It makes rendering impossible', 'It permanently deletes the mesh', 'It only works on text'], answer: 0, explanation: 'Modifiers are non-destructive: the base mesh stays simple and editable until you choose to apply them.' },
  // Selenium
  { id: 'se-1', skill: 'Selenium', difficulty: 1, prompt: 'What is Selenium used for?', options: ['Controlling a web browser automatically, mostly for testing', 'Designing web pages', 'Storing data', 'Compressing images'], answer: 0, explanation: 'A script opens pages, clicks and types, just as a person would.' },
  { id: 'se-2', skill: 'Selenium', difficulty: 2, prompt: 'How does a test find a button on the page?', options: ['With a locator, such as its id or a CSS selector', 'By its position on your monitor', 'By its colour', 'By the time it loaded'], answer: 0, explanation: 'find_element takes a locator strategy and a value, for example By.ID and "submit".' },
  { id: 'se-3', skill: 'Selenium', difficulty: 3, prompt: 'A test sometimes fails because a button has not appeared yet. What is the best fix?', options: ['An explicit wait for that element to be ready', 'A fixed sleep of 10 seconds', 'Running the test twice', 'Removing the button from the page'], answer: 0, explanation: 'An explicit wait continues as soon as the element is ready. Fixed sleeps are slow and still fail on a bad day.' },
  // Solidity
  { id: 'so-1', skill: 'Solidity', difficulty: 1, prompt: 'What is a smart contract?', options: ['A program stored on a blockchain that runs exactly as written', 'A legal document in PDF form', 'A cryptocurrency wallet app', 'A type of database backup'], answer: 0, explanation: 'Once deployed, its code and data live on the chain, and anyone can call its functions.' },
  { id: 'so-2', skill: 'Solidity', difficulty: 2, prompt: 'What is gas?', options: ['The fee paid for the computation a transaction uses', 'The speed of the network', 'A kind of token standard', 'The size of a block'], answer: 0, explanation: 'Every operation costs gas, so inefficient code costs users real money.' },
  { id: 'so-3', skill: 'Solidity', difficulty: 3, prompt: 'How do you defend against a re-entrancy attack?', options: ['Update the contract\'s state before sending funds to another address', 'Send the funds first, then update the state', 'Make every function public', 'Use larger numbers'], answer: 0, explanation: 'If the balance is reduced before the transfer, a malicious contract that calls back finds nothing left to take.' },
  // Cybersecurity
  { id: 'sec-1', skill: 'Cybersecurity', difficulty: 1, prompt: 'What is phishing?', options: ['Tricking someone into giving information through a fake message or site', 'Guessing a password by trying every combination', 'Overloading a server with traffic', 'Encrypting files for ransom'], answer: 0, explanation: 'A fake login page or urgent email is the most common way accounts are stolen.' },
  { id: 'sec-2', skill: 'Cybersecurity', difficulty: 2, prompt: 'Why are passwords stored as salted hashes?', options: ['If the database leaks, the real passwords are not exposed', 'It makes logging in faster', 'It lets staff read forgotten passwords', 'It makes passwords shorter'], answer: 0, explanation: 'A hash cannot be reversed, and a unique salt stops attackers using ready-made tables of common passwords.' },
  { id: 'sec-3', skill: 'Cybersecurity', difficulty: 3, prompt: 'What is the main defence against SQL injection?', options: ['Parameterised queries, so input is never treated as SQL', 'Hiding the login page', 'Using a longer table name', 'Turning off error messages'], answer: 0, explanation: 'The attack works by input changing the query itself. Parameters keep the input as data only.' },
  // Data Structures
  { id: 'ds-1', skill: 'Data Structures', difficulty: 1, prompt: 'Which structure removes the most recently added item first?', options: ['A stack', 'A queue', 'A tree', 'A graph'], answer: 0, explanation: 'A stack is last in, first out, like a pile of plates. A queue is first in, first out.' },
  { id: 'ds-2', skill: 'Data Structures', difficulty: 2, prompt: 'How fast is binary search on a sorted array of n items?', options: ['O(log n)', 'O(n)', 'O(n²)', 'O(1)'], answer: 0, explanation: 'Each step halves what is left to search, so a million items need about 20 steps.' },
  { id: 'ds-3', skill: 'Data Structures', difficulty: 3, prompt: 'Why can a hash table usually find a key in constant time?', options: ['A hash function works out where the key is stored directly', 'It keeps the keys sorted', 'It checks every key very quickly', 'It stores each key twice'], answer: 0, explanation: 'There is no searching: the key is turned into a position. Collisions are what make it slower in bad cases.' },
  // Raspberry Pi
  { id: 'rpi-1', skill: 'Raspberry Pi', difficulty: 1, prompt: 'What is a Raspberry Pi?', options: ['A small, low-cost computer that runs a full operating system', 'A sensor for measuring temperature', 'A programming language', 'A type of battery'], answer: 0, explanation: 'Unlike an Arduino, it runs Linux and can do the work of a small desktop.' },
  { id: 'rpi-2', skill: 'Raspberry Pi', difficulty: 2, prompt: 'What are the GPIO pins for?', options: ['Connecting and controlling electronics such as LEDs and sensors', 'Charging the board', 'Connecting to Wi-Fi', 'Cooling the processor'], answer: 0, explanation: 'Code can switch a pin on or off, or read whether it is receiving a signal.' },
  { id: 'rpi-3', skill: 'Raspberry Pi', difficulty: 3, prompt: 'Why put a resistor in series with an LED on a GPIO pin?', options: ['To limit the current so the LED and the pin are not damaged', 'To make the LED brighter', 'To change the LED\'s colour', 'To store the pin\'s state'], answer: 0, explanation: 'An LED alone draws too much current. The resistor keeps it within what the pin can safely supply.' },
  // Android
  { id: 'an-1', skill: 'Android', difficulty: 1, prompt: 'What is an Activity?', options: ['A single screen of an app', 'A background download', 'A database table', 'An app icon'], answer: 0, explanation: 'Each screen the user sees is usually one Activity, or a Fragment inside one.' },
  { id: 'an-2', skill: 'Android', difficulty: 2, prompt: 'Where must permissions such as internet access be declared?', options: ['In AndroidManifest.xml', 'In the layout file', 'In strings.xml', 'In the app icon'], answer: 0, explanation: 'The manifest tells the system what the app contains and what it needs to be allowed to do.' },
  { id: 'an-3', skill: 'Android', difficulty: 3, prompt: 'Why should a network request not run on the main thread?', options: ['It blocks the screen from updating, so the app freezes', 'It uses more battery', 'It makes the request slower', 'It deletes the app\'s data'], answer: 0, explanation: 'The main thread draws the screen. Android refuses network calls on it and shows "App not responding" when it is blocked.' },
  // Tableau
  { id: 'tb-1', skill: 'Tableau', difficulty: 1, prompt: 'What is Tableau used for?', options: ['Turning data into charts and dashboards', 'Writing code', 'Editing video', 'Managing email'], answer: 0, explanation: 'You drag fields onto a canvas and it draws the chart.' },
  { id: 'tb-2', skill: 'Tableau', difficulty: 2, prompt: 'What is the difference between a dimension and a measure?', options: ['A dimension is a category to group by; a measure is a number to total or average', 'A dimension is a number; a measure is a category', 'Dimensions are only dates', 'There is no difference'], answer: 0, explanation: 'Region is a dimension and sales is a measure: together they give sales per region.' },
  { id: 'tb-3', skill: 'Tableau', difficulty: 3, prompt: 'What is a calculated field?', options: ['A new field made from existing fields with a formula', 'A field imported from another file', 'A field that is hidden', 'A chart title'], answer: 0, explanation: 'For example, profit divided by sales gives a profit ratio you can use like any other field.' },
  // Photoshop
  { id: 'ps-1', skill: 'Photoshop', difficulty: 1, prompt: 'What are layers for?', options: ['Editing parts of an image separately without affecting the rest', 'Making the file smaller', 'Printing the image', 'Adding sound'], answer: 0, explanation: 'Text, a background and a photo can each sit on their own layer and be moved or changed alone.' },
  { id: 'ps-2', skill: 'Photoshop', difficulty: 2, prompt: 'What does a layer mask do?', options: ['Hides parts of a layer without deleting them', 'Deletes the layer', 'Merges all layers', 'Changes the image size'], answer: 0, explanation: 'Painting black on the mask hides that area and white brings it back, so nothing is lost.' },
  { id: 'ps-3', skill: 'Photoshop', difficulty: 3, prompt: 'Why use an adjustment layer instead of changing the image directly?', options: ['The change can be edited or removed later; the original pixels stay untouched', 'It makes the image print faster', 'It is the only way to change colours', 'It reduces the number of layers'], answer: 0, explanation: 'This is non-destructive editing: brightness or colour can be re-tuned at any time.' },
  // Networking
  { id: 'nw-1', skill: 'Networking', difficulty: 1, prompt: 'What does an IP address identify?', options: ['A device on a network', 'A file on a disk', 'A user\'s password', 'A website\'s design'], answer: 0, explanation: 'Data is sent to an IP address in the same way a letter is sent to a postal address.' },
  { id: 'nw-2', skill: 'Networking', difficulty: 2, prompt: 'What does DNS do?', options: ['Turns a name such as example.com into an IP address', 'Encrypts web traffic', 'Blocks unwanted traffic', 'Speeds up downloads'], answer: 0, explanation: 'It is the phone book of the internet: names for people, numbers for computers.' },
  { id: 'nw-3', skill: 'Networking', difficulty: 3, prompt: 'What is the difference between TCP and UDP?', options: ['TCP checks that data arrives, and in order; UDP is faster but gives no guarantee', 'UDP checks delivery; TCP gives no guarantee', 'TCP is only used for video', 'They are two names for the same thing'], answer: 0, explanation: 'Web pages and files use TCP. Live video and games often use UDP, where a late packet is useless anyway.' },
  // MATLAB
  { id: 'mat-1', skill: 'MATLAB', difficulty: 1, prompt: 'What does this create?', code: 'A = [1 2; 3 4]', options: ['A 2 by 2 matrix', 'A list of four separate variables', 'A text string', 'A plot'], answer: 0, explanation: 'Spaces separate the columns and the semicolon starts a new row.' },
  { id: 'mat-2', skill: 'MATLAB', difficulty: 2, prompt: 'What is the difference between A*B and A.*B?', options: ['A*B is matrix multiplication; A.*B multiplies element by element', 'A.*B is matrix multiplication; A*B multiplies element by element', 'A.*B divides instead of multiplying', 'There is no difference'], answer: 0, explanation: 'The dot makes an operator work on matching elements, which is what you usually want for data.' },
  { id: 'mat-3', skill: 'MATLAB', difficulty: 3, prompt: 'Why is vectorised code usually preferred over a for-loop?', options: ['Operations on whole arrays are optimised, so it runs faster and is shorter', 'Loops are not allowed in MATLAB', 'Vectorised code uses no memory', 'Loops give wrong answers'], answer: 0, explanation: 'y = x.^2 squares every element in one optimised step instead of one at a time.' },
]

/** Other names students type for skills in the question bank. */
const SKILL_ALIASES: Record<string, string[]> = {
  Flutter: ['flutter', 'dart'],
  MongoDB: ['mongodb', 'mongo', 'mongo db'],
  Django: ['django'],
  Flask: ['flask'],
  Docker: ['docker', 'containers'],
  Figma: ['figma'],
  TypeScript: ['typescript', 'ts'],
  PHP: ['php'],
  Kotlin: ['kotlin'],
  Firebase: ['firebase', 'firestore'],
  Excel: ['excel', 'ms excel', 'microsoft excel'],
  Linux: ['linux', 'ubuntu', 'bash', 'shell', 'command line'],
  Angular: ['angular', 'angularjs'],
  Vue: ['vue', 'vue.js', 'vuejs'],
  'Next.js': ['next.js', 'nextjs', 'next'],
  Express: ['express', 'express.js', 'expressjs'],
  'Spring Boot': ['spring boot', 'springboot', 'spring'],
  'C#': ['c#', 'csharp', 'c sharp', '.net', 'dotnet', 'asp.net'],
  Go: ['go', 'golang'],
  Swift: ['swift', 'swiftui', 'ios'],
  'React Native': ['react native', 'reactnative'],
  TensorFlow: ['tensorflow', 'keras'],
  PyTorch: ['pytorch', 'torch'],
  pandas: ['pandas'],
  NumPy: ['numpy'],
  OpenCV: ['opencv', 'open cv', 'cv2'],
  MySQL: ['mysql'],
  PostgreSQL: ['postgresql', 'postgres'],
  AWS: ['aws', 'amazon web services'],
  Kubernetes: ['kubernetes', 'k8s'],
  GraphQL: ['graphql'],
  'Tailwind CSS': ['tailwind css', 'tailwind', 'tailwindcss'],
  Bootstrap: ['bootstrap'],
  'Power BI': ['power bi', 'powerbi'],
  R: ['r', 'r programming', 'rstudio'],
  Unity: ['unity', 'unity3d'],
  Blender: ['blender'],
  Selenium: ['selenium'],
  Solidity: ['solidity', 'blockchain', 'smart contracts', 'ethereum'],
  Cybersecurity: ['cybersecurity', 'cyber security', 'ethical hacking'],
  'Data Structures': ['data structures', 'dsa', 'algorithms', 'data structures and algorithms'],
  'Raspberry Pi': ['raspberry pi', 'raspberrypi'],
  Android: ['android', 'android studio'],
  Tableau: ['tableau'],
  Photoshop: ['photoshop', 'adobe photoshop'],
  Networking: ['networking', 'computer networks', 'ccna'],
  MATLAB: ['matlab'],
}

/** Skills beyond the built-in chips that have their own test questions, for suggestions in the "Other" box. */
export const EXTRA_QUIZ_SKILLS = Object.keys(SKILL_ALIASES).sort((a, b) => a.localeCompare(b))

/** The question bank's name for a typed skill ("mongo" gives "MongoDB"), or the text as typed. */
export function canonicalSkillName(name: string) {
  const typed = name.trim().toLowerCase()
  return Object.keys(SKILL_ALIASES).find(skill => SKILL_ALIASES[skill].includes(typed)) ?? name
}

export const hasKnowledgeQuestions = (skill: string) => QUESTION_BANK.some(question => question.skill === skill)

/**
 * Three questions for a skill that has no questions in the bank. They cannot test knowledge,
 * so they ask what the student has actually done, in the same steps as the three levels:
 * followed a tutorial, built something alone, can debug it independently.
 */
export function experienceQuestions(skill: string): QuizQuestion[] {
  const id = skill.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const options = ['Yes', 'Not yet']
  return [
    { id: `own-${id}-1`, skill, kind: 'experience', difficulty: 1, prompt: `Have you used ${skill} by following a tutorial, a course or a class exercise?`, options, answer: 0, explanation: '' },
    { id: `own-${id}-2`, skill, kind: 'experience', difficulty: 2, prompt: `Have you built something small with ${skill} on your own, without following a tutorial step by step?`, options, answer: 0, explanation: '' },
    { id: `own-${id}-3`, skill, kind: 'experience', difficulty: 3, prompt: `When something breaks in ${skill}, can you find and fix the problem yourself and explain why the fix works?`, options, answer: 0, explanation: '' },
  ]
}

/** How many skills a single quiz covers, so it stays around five minutes. */
export const MAX_QUIZ_SKILLS = 5

/**
 * The skills one quiz covers: the first MAX_QUIZ_SKILLS, plus any later skill that only has an
 * experience check (three quick yes-or-no questions), so a skill the student added is never skipped.
 */
export function quizSelection(skills: string[]): string[] {
  return [...skills.slice(0, MAX_QUIZ_SKILLS), ...skills.slice(MAX_QUIZ_SKILLS).filter(skill => !hasKnowledgeQuestions(skill))]
}

/** Questions for the given skills, easiest first within each skill, with answer options shuffled. */
export function buildQuiz(skills: string[]): QuizQuestion[] {
  return quizSelection(skills).flatMap(skill => {
    const bank = QUESTION_BANK.filter(q => q.skill === skill).sort((a, b) => a.difficulty - b.difficulty)
    return bank.length ? bank.map(shuffleOptions) : experienceQuestions(skill)
  })
}

function shuffleOptions(question: QuizQuestion): QuizQuestion {
  const order = question.options.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]]
  }
  return { ...question, options: order.map(i => question.options[i]), answer: order.indexOf(question.answer) }
}
