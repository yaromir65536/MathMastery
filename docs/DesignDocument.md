# MathMastery

When our parents tell us, "Study, study, and study some more," I can't help but wonder: which subject is truly the most important? If you take a closer look at the various facets of human life, it becomes clear that mathematics is the "queen of the sciences." Regardless of the profession you choose to pursue, mathematics lies at the foundation it cultivates the ability to think logically, analyze, and solve problems, all while giving your brain a rigorous workout. When it comes to school-aged children, it is clear given their developmental stage that they find it easier to acquire knowledge through play.

That is why I came up with the idea of creating a mathematics app, a tool designed to spark students' interest and help them engage enthusiastically with this wonderful field of study.

I personally enjoy being creative and exploring topics at the intersection of information technology and engineering. My goal for this project is to gain skills in digital product creation by navigating every stage of the process from design, structure, development, and integration deployment to testing and beyond. This will be an incredible experience, as it will allow me to see firsthand how the process of building a digital product works from the inside.

## Learning Goal

I want to learn how to build a website by building one. I've always enjoyed making things and finding out how things work, particularly in the computer world. I like to play with ideas and see how technology can be used to solve problems. I also want to understand how websites and apps are put together and how all the various parts of them work. That's why I've chosen web development as my learning objective.

I want to learn how to design and build websites and how to use programming languages, specifically JavaScript to get them to work. I want to understand how HTML and CSS are used to build and style web pages. I'd like to learn how to make websites interactive, for example allowing users to answer questions, click buttons and get results. I also want to learn how to store data so that users can save their scores and keep track of their progress.

During this project I also want to learn how to find and fix problems with my code test features and ensure that the website works as it should. I also want to learn how to publish a website so that other people can use it.

By the end of the project I expect to have improved my programming and web design skills and be able to build my own working website. I also hope to have a good understanding of how a website is developed from the initial concept right through to the finished product.

## Why I chose MathsMastery

When I was picking my project I was thinking about websites and apps that I could build. I wanted to choose something that I would find interesting to work on and something that would be useful to people. After a bit of thought I settled on Mathmastery. It was something that I was going to love to work on and something that would be of use to people.

Maths is a subject which teaches you to think logically and to solve problems. A lot of students find it difficult and boring particularly when they're doing the same type of exercise again and again. I thought that a website with exercises on it would be a great way of making maths more fun and would get students to do some regular practice. I also thought it would be a good idea to have different levels of difficulty so that you could work your way up and feel a real sense of progression.

Another reason I chose this project was that I wanted to build something that people could actually use. For instance students could select a maths topic, do some exercises, see their results and track their progress. That would give them an idea of what they knew and what they didn't know, an idea of where they were and where they needed to go to improve.

I also quite like this project as it gives me the opportunity to learn some skills. I'll be working on website design, programming JavaScript, databases, learning how to write features, how to properly test the website and then how to get it live. Each of those steps will be a step in my development.

Overall I went with MathMastery as it's in line with my interests and has a genuine purpose. It'll help me develop my skills in the process of building a tool that will in turn make maths learning more engaging for students.

## Product Goal

My product goal is to build and develop a web app called MathMastery. It's going to be an online maths learning website which will help people to improve their maths through a range of interactive exercises and personalised learning. It's primarily aimed at students who want to do some maths and improve their maths in various topics.

MathMastery is going to cover a wide range of mathematical topics, starting with the basics of arithmetic and working up through to more complex areas such as algebra, equations and trigonometry. The user will be able to pick a topic, do some exercises and get feedback on their answers. I would also like to have a range of difficulty levels so that the students can work through their skills in a progressive manner.

Another big feature will be a progress tracking system. You'll be able to see your scores and stats for each topic and this will allow you to see where you're strong and where you need to work harder. The whole idea is to make the learning process more structured and for the students to be able to see their progress over time.

The site will also have an admin area for managers. This will allow authorised managers to add new exercises, edit existing ones and introduce new mathematical topics without having to go into the website code at all. That will make it much easier to keep the site up to date and to add more learning material in the future.

To achieve that, I'm going to break the project down into a number of stages. First off I'm going to do some research into existing maths websites and learning platforms to get a good understanding of what they have to offer in terms of features and design. I'll then go on to plan out the structure of the site and design the main pages. From there I'll start coding the various features in (the exercises, the progress tracking, the admin area etc). Once the core bits are all done I'll test the site, iron out any bugs and make sure everything is working properly and finally I'll go ahead and launch MathMastery online so that others can use it.

I'll be following my project plan and success criteria throughout the project to check my progress. The end goal is to produce a working website which is easy to use and useful to students and which can then be developed with further features in the future.

Here is my following plan:

| Stage | Tasks | Deadline |
|---|---|---|
| Product planning | Find the target audience, research user needs, make a success criteria and decide which features will be included in the first version. | 20th October |
| Start Programming the website | Make a new javascript project and add all of my ideas like different topics and an admin area. | 15th November |
| Buy a domain | Research where I can buy a domain and then buy a domain. | 20th November |
| Alpha and Beta testing | Open my website as alpha/beta version to see for any bugs in the code. | 1st December |
| Official launch | After testing, I will launch the final version of the website. | 20th December |

When researching, I will make research to understand the requirements of my website and choose appropriate tools. Here are some of the research questions:

| Research Question | How this will help me in making the project |
|---|---|
| How do existing platforms organise topics, present exercises, and display progress? | Helps me understand useful features and develop an appropriate user experience. |
| What makes a learning interface clear, accessible, and easy to navigate? | Helps me design interfaces that learners can use with no difficulty. |
| How can I keep user accounts safe? | Helps me prevent unauthorised access and protect user data. |

## Technical Approach

I want to build MathMastery without depending on cloud services or ready-made backends. Every part of the website, including the server, the database and the login system, will be written by me, so I understand how it all works. It also means the project does not rely on any outside company's accounts or pricing.

I will only use tools that already come with a standard Mac, so nothing needs to be installed:

| Part | Tool | What it does |
|---|---|---|
| Web pages | HTML, CSS and JavaScript (no frameworks) | What the user sees and clicks on: topics, exercises, results |
| Server | Python 3 (built-in `http.server` module) | Sends the pages to the browser and answers requests such as "save this answer" or "give me the exercises for Algebra" |
| Database | SQLite (built into Python) | Stores users, topics, exercises and every answer in one file |
| Account security | Python's built-in `hashlib` and `secrets` modules | Passwords are never stored as plain text, only as salted hashes. Logged-in users get a random session token |

The database will have five tables:

| Table | What it stores |
|---|---|
| users | name, email, password hash, role (student or admin) |
| sessions | who is logged in: a hash of each login token and when it expires |
| topics | topic name, description and order |
| exercises | topic, difficulty (easy, medium, hard), question, answer and answer options |
| attempts | which user answered which exercise, whether it was correct and when |

The server checks every request. Students can only see and save their own results, and only users with the admin role can add or change topics and exercises.

To make the website available online, the same Python program will run on a computer connected to the internet, and my domain will point to it.

## Success Criteria

I've picked these success criteria as they cover the key bits of what my website needs to do. Users obviously need to be able to get to the site and have a range of maths exercises to work through. They should be able to view their results and have some idea of what they need to work on. The managers will need an admin area so they can add and edit exercises as required. They also need to be able to add new topics so that the site can continue to develop.

| Success criteria | Planned actions | Evidence of achievement |
|---|---|---|
| Web-application is built and accessible online. | Make the application and publish it so that people can visit the website. | Users can open and use the website with no problem |
| Users have access to different math exercises. | Create exercises for all four topics | Users can answer questions and see their results. |
| Users can see their statistics on various math topics and where to improve. | Create a dashboard to show results for each topic | Users can see their scores and places where they need to improve at |
| Managers can add and modify exercises in it. | Create an admin only area so that the manager can create and add new tasks | Managers can add new tasks without changing code |
