import { Link } from 'react-router-dom';

export default function NotFound({ message = 'The page you are looking for does not exist.' }) {
  return (
    <div className="container page narrow center">
      <h1>Page not found</h1>
      <p className="lead">{message}</p>
      <div className="row-gap center">
        <Link to="/" className="btn btn-ghost">Home</Link>
        <Link to="/dsa" className="btn btn-primary">Browse DSA lessons</Link>
      </div>
    </div>
  );
}
