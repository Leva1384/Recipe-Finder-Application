
const express = require('express');
const { neon } = require('@neondatabase/serverless');

const app = express();
const port = 3000;


app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.use((_, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With,content-type');
  res.setHeader('Access-Control-Allow-Credentials', true);
  next();
});

const DATABASE_URL = 'postgresql://neondb_owner:VEvp1yIHUP3S@ep-shy-voice-a5fcduye-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require';
const sql = neon(DATABASE_URL);



// Get all recipes
app.get('/recipes', async (_, res) => {
  try {
    const recipes = await sql`SELECT * FROM recipes;`;
    res.json(recipes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch recipes' });
  }
});

// Search recipes by ingredients or name
app.get('/recipes/search', async (req, res) => {
  const { ingredients, name } = req.query;
  try {
    const recipes = await sql`
      SELECT * FROM recipes
      WHERE ingredients ILIKE ${`%${ingredients || ''}%`}
         OR name ILIKE ${`%${name || ''}%`};
    `;
    res.json(recipes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error searching recipes' });
  }
});

// Get recipe by id
app.get('/recipes/:id', async (req, res) => {
  try {
    const recipeId = Number(req.params.id);
    if (isNaN(recipeId)) {
      return res.status(400).json({ error: 'Invalid recipe ID' });
    }

    const recipe = await sql`SELECT * FROM recipes WHERE id = ${recipeId}`;
    if (recipe.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }

    res.json(recipe[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Add new recipe
app.post('/recipes', async (req, res) => {
  try {
    const { name, ingredients, instructions, time } = req.body;

    if (!name || !ingredients || !instructions || !time) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // check duplicate
    const existing = await sql`SELECT * FROM recipes WHERE name = ${name}`;
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Recipe with the same name already exists' });
    }

    // convert "HH:MM" to minutes
    let cookingTime = 0;
    try {
      const [hours, minutes] = time.split(':').map(Number);
      cookingTime = hours * 60 + minutes;
    } catch (err) {
      return res.status(400).json({ error: 'Invalid time format, must be HH:MM' });
    }

    const created = await sql`
      INSERT INTO recipes (name, ingredients, instructions, cooking_time)
      VALUES (${name}, ${ingredients}, ${instructions}, ${cookingTime})
      RETURNING *;
    `;

    res.status(201).json(created[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add recipe' });
  }
});

// Add to favorites
app.post('/favorites/add', async (req, res) => {
  try {
    const { user_id, recipe_id } = req.body;
    if (!user_id || !recipe_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const existing = await sql`SELECT * FROM favorites WHERE user_id=${user_id} AND recipe_id=${recipe_id}`;
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Recipe already in favorites' });
    }

    const created = await sql`
      INSERT INTO favorites (user_id, recipe_id)
      VALUES (${user_id}, ${recipe_id})
      RETURNING *;
    `;
    res.status(201).json(created[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add favorite' });
  }
});

// Remove from favorites
app.post('/favorites/remove', async (req, res) => {
  try {
    const { user_id, recipe_id } = req.body;
    if (!user_id || !recipe_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const existing = await sql`SELECT * FROM favorites WHERE user_id=${user_id} AND recipe_id=${recipe_id}`;
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Recipe not in favorites' });
    }

    await sql`DELETE FROM favorites WHERE user_id=${user_id} AND recipe_id=${recipe_id}`;
    res.json({ success: 'Recipe removed from favorites' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove favorite' });
  }
});

app.listen(port, () => console.log(`My App listening at http://localhost:${port}`));
