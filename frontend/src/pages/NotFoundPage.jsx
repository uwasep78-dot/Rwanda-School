import {Link} from 'react-router-dom';
export default function NotFoundPage(){
  return (
    <main className="notfound">
      <div>
        <h1>404</h1>
        <p>The page you are looking for does not exist.</p>
        <Link className="btn btn-blue" to="/">Go back home</Link>
      </div>
    </main>
  );
}
