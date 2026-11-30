package rw.internconnect.auth;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import rw.internconnect.user.*;
@Service
public class AuthService {
    private final UserRepository users; private final PasswordEncoder encoder; private final rw.internconnect.security.JwtService jwt;
    public AuthService(UserRepository users, PasswordEncoder encoder, rw.internconnect.security.JwtService jwt) {
        this.users=users; this.encoder=encoder; this.jwt=jwt;
    }
    public AuthDtos.UserResponse registerStudent(AuthDtos.RegisterStudentRequest request) {
        String email=request.email().trim().toLowerCase();
        if(users.existsByEmail(email)) throw new ResponseStatusException(HttpStatus.CONFLICT,"Email is already registered");
        if(users.existsByPhone(request.phone().trim())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Phone number is already registered");
        AppUser user=new AppUser(); user.setFullName(request.fullName().trim()); user.setEmail(email);
        user.setPhone(request.phone().trim()); user.setPasswordHash(encoder.encode(request.password()));
        user.setRole(Role.STUDENT);
        return toResponse(users.save(user));
    }
    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request) {
        AppUser user=users.findByEmail(request.email().trim().toLowerCase())
            .orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid email or password"));
        if(!user.isEnabled() || !encoder.matches(request.password(),user.getPasswordHash()))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid email or password");
        return new AuthDtos.AuthResponse(jwt.createToken(user),toResponse(user));
    }
    public AuthDtos.UserResponse currentUser(String email) {
        return users.findByEmail(email).map(this::toResponse)
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"User not found"));
    }
    private AuthDtos.UserResponse toResponse(AppUser u) {
        return new AuthDtos.UserResponse(u.getId(),u.getFullName(),u.getEmail(),u.getPhone(),u.getRole().name());
    }
}
