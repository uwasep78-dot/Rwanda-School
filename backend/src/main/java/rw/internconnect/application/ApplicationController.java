package rw.internconnect.application;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/applications")
public class ApplicationController {
    private final ApplicationService service;
    public ApplicationController(ApplicationService service){this.service=service;}
    @PostMapping("/internships/{internshipId}") @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('STUDENT')")
    public InternshipApplication apply(@PathVariable String internshipId,Authentication auth){return service.apply(auth.getName(),internshipId);}
    @GetMapping("/mine") @PreAuthorize("hasRole('STUDENT')")
    public List<InternshipApplication> mine(Authentication auth){return service.mine(auth.getName());}
}
