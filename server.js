const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'movies.json');
const readMovies = (callback) => {
  fs.readFile(DATA_FILE, 'utf8', (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        return callback(null, { movies: [] });
      }
      return callback(err);
    }
    try {
      const json = JSON.parse(data || '{"movies": []}');
      callback(null, json);
    } catch (e) {
      callback(e);
    }
  });
};
const writeMovies = (data, callback) => {
  fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf8', callback);
}
const parseBody = (req, callback) => {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    try {
      callback(null, body ? JSON.parse(body) : {});
    } catch (e) {
      callback(e);
    }
  });
};
const server = http.createServer((req, res) => {
  const urlParts = req.url.split('?')[0];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method === 'GET' && urlParts === '/movies') {
    readMovies((err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Internal Server Error' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data.movies));
    });
  }
  else if (req.method === 'GET' && urlParts.startsWith('/movies/')) {
    const id = parseInt(urlParts.split('/')[2]);
    if (isNaN(id)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid ID' }));
    }

    readMovies((err, data) => {
      if (err) {
        res.writeHead(500);
        return res.end(JSON.stringify({ error: 'Server Error' }));
      }
      const movie = data.movies.find(m => m.id === id);
      if (!movie) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Movie not found' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(movie));
    });
  }
  else if (req.method === 'POST' && urlParts === '/movies') {
    parseBody(req, (err, newMovie) => {
      if (err) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }

      readMovies((err, data) => {
        if (err) {
          res.writeHead(500);
          return res.end(JSON.stringify({ error: 'Server Error' }));
        }

        // Generate ID
        const maxId = data.movies.length > 0 
          ? Math.max(...data.movies.map(m => m.id)) 
          : 0;
        newMovie.id = maxId + 1;
        newMovie.createdAt = new Date().toISOString();

        data.movies.push(newMovie);

        writeMovies(data, (err) => {
          if (err) {
            res.writeHead(500);
            return res.end(JSON.stringify({ error: 'Failed to save movie' }));
          }
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(newMovie));
        });
      });
    });
  }
  else if (req.method === 'PUT' && urlParts.startsWith('/movies/')) {
    const id = parseInt(urlParts.split('/')[2]);
    if (isNaN(id)) {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: 'Invalid ID' }));
    }

    parseBody(req, (err, updatedData) => {
      if (err) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }

      readMovies((err, data) => {
        if (err) {
          res.writeHead(500);
          return res.end(JSON.stringify({ error: 'Server Error' }));
        }

        const index = data.movies.findIndex(m => m.id === id);
        if (index === -1) {
          res.writeHead(404);
          return res.end(JSON.stringify({ error: 'Movie not found' }));
        }
        data.movies[index] = {
          ...data.movies[index],
          ...updatedData,
          id: id,                    // don't change ID
          updatedAt: new Date().toISOString()
        };

        writeMovies(data, (err) => {
          if (err) {
            res.writeHead(500);
            return res.end(JSON.stringify({ error: 'Failed to update' }));
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data.movies[index]));
        });
      });
    });
  }
  else if (req.method === 'DELETE' && urlParts.startsWith('/movies/')) {
    const id = parseInt(urlParts.split('/')[2]);
    if (isNaN(id)) {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: 'Invalid ID' }));
    }

    readMovies((err, data) => {
      if (err) {
        res.writeHead(500);
        return res.end(JSON.stringify({ error: 'Server Error' }));
      }

      const initialLength = data.movies.length;
      data.movies = data.movies.filter(m => m.id !== id);

      if (data.movies.length === initialLength) {
        res.writeHead(404);
        return res.end(JSON.stringify({ error: 'Movie not found' }));
      }

      writeMovies(data, (err) => {
        if (err) {
          res.writeHead(500);
          return res.end(JSON.stringify({ error: 'Failed to delete' }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Movie deleted successfully' }));
      });
    });
  }
  else if (req.method === 'GET' && urlParts === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      message: "Movie Review API is running! Use /movies endpoint."
    }));
  }

  else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Route not found' }));
  }
});

server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📂 Data file: ${DATA_FILE}`);
});